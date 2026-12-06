package com.vibrations.visualiser.gl

import android.content.Context
import android.opengl.GLES30
import android.util.Log
import com.vibrations.visualiser.model.Look
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * The living art engine: GPU simulations that run on the artwork, all state in half-float
 * ping-pong textures, all work in fragment shaders (no compute, so it runs on any GLES 3.0 GPU).
 *
 *  - "rd"        Gray-Scott reaction-diffusion, steered by the picture (live/rd.frag).
 *  - "fluid"     velocity field + advected dye (live/flow.frag, live/ink.frag).
 *  - "particles" one particle per piece of the picture: physics in live/pfx.frag, drawn as
 *                point sprites straight from the state texture (live/pfx.vert), so there is
 *                no CPU work and no vertex buffers however many particles there are.
 *
 * The renderer supplies uniforms through [Host.prep]; this class owns the targets and steps.
 */
class LiveSim(private val context: Context, private val vs: String, private val livePre: String) {

    interface Host {
        /** Sets the shared uniforms (audio, palette, image textures on units 0/1, live params). */
        fun prep(p: Program)
        fun draw()
        fun bindTex(unit: Int, tex: Int)
        fun onError(message: String)
    }

    private val progs = HashMap<String, Program>()
    private val broken = HashSet<String>()
    private val failed = HashSet<String>()

    private var a: Target? = null
    private var b: Target? = null
    private var va: Target? = null
    private var vb: Target? = null
    private var key = ""
    var kind: String? = null; private set
    var shard = false; private set
    var w = 0; private set
    var h = 0; private set
    private var resetPending = true
    private var stepAcc = 0f
    private var seedCount = 0
    private var maxPoint = 64f

    /** Current state texture (RD field / dye / particle state), or 0. */
    val stateTex get() = a?.tex ?: 0
    /** Fluid velocity texture, or 0. */
    val velTex get() = va?.tex ?: 0

    fun requestReset() { resetPending = true }

    /** A new GL context: every object is gone without needing deletion. */
    fun onContextLost() {
        progs.clear(); broken.clear(); failed.clear()
        a = null; b = null; va = null; vb = null; key = ""; kind = null
        val r = FloatArray(2)
        GLES30.glGetFloatv(GLES30.GL_ALIASED_POINT_SIZE_RANGE, r, 0)
        maxPoint = max(8f, r[1])
    }

    fun release() {
        listOf(a, b, va, vb).forEach { it?.release() }
        a = null; b = null; va = null; vb = null; key = ""; kind = null
    }

    private fun prog(name: String): Program? {
        progs[name]?.let { return it }
        if (name in broken) return null
        return try {
            val p = if (name == "draw") Program(loadAsset(context, "shaders/live/pfx.vert"), loadAsset(context, "shaders/live/pfx_draw.frag"))
            else Program(vs, livePre + loadAsset(context, "shaders/live/$name.frag"))
            progs[name] = p
            p
        } catch (e: Exception) {
            Log.e("LiveSim", "$name failed", e)
            broken.add(name)
            null
        }
    }

    /** Compiles one more simulation program; returns false when all are done. */
    fun prewarmNext(): Boolean {
        for (n in listOf("rd", "flow", "ink", "pfx", "draw")) if (n !in progs && n !in broken) { prog(n); return true }
        return false
    }

    /**
     * Makes sure the state for [simKind] exists at the right size. Returns false if this
     * device can't run it (the caller then falls back to a still picture).
     */
    fun ensure(simKind: String, isShard: Boolean, canvasW: Int, canvasH: Int, imgW: Int, imgH: Int, lk: Look, host: Host): Boolean {
        val short = min(canvasW, canvasH).toFloat()
        fun aspect(n: Int) = Pair(max(8, (n * canvasW / short).roundToInt()), max(8, (n * canvasH / short).roundToInt()))
        val (sw, sh) = when (simKind) {
            "rd" -> aspect((520 - 320 * lk.liveScale).roundToInt())
            "fluid" -> aspect(min(540, (short / 2).roundToInt()))
            else -> {
                val l = if (isShard) (64 - 46 * lk.liveScale).roundToInt() else (360 - 220 * lk.liveScale).roundToInt()
                if (imgW >= imgH) Pair(l, max(4, (l.toFloat() * imgH / imgW).roundToInt()))
                else Pair(max(4, (l.toFloat() * imgW / imgH).roundToInt()), l)
            }
        }
        val k = "$simKind:$isShard:$sw:$sh:${if (simKind == "fluid") "$canvasW/$canvasH" else ""}"
        if (k == key && a != null) return true
        if (k in failed) return false
        release()
        val need = when (simKind) { "rd" -> listOf("rd"); "fluid" -> listOf("flow", "ink"); else -> listOf("pfx", "draw") }
        if (need.any { prog(it) == null }) {
            failed.add(k)
            host.onError("This mode isn't supported on this device")
            return false
        }
        try {
            a = Target(sw, sh, true); b = Target(sw, sh, true)
            if (simKind == "fluid") {
                val (vw, vh) = aspect(160)
                va = Target(vw, vh, true); vb = Target(vw, vh, true)
            }
        } catch (e: Exception) {
            Log.e("LiveSim", "targets", e)
            release()
            failed.add(k)
            host.onError("Living modes need half-float rendering, which this GPU doesn't offer")
            return false
        }
        kind = simKind; shard = isShard; w = sw; h = sh; key = k
        resetPending = true
        return true
    }

    private fun swap() { val t = a; a = b; b = t }
    private fun swapV() { val t = va; va = vb; vb = t }

    /**
     * Advances the simulation by [dt] seconds. [kick] is true on the frame a new kick arrived
     * (strength [kickAmt]); [touch] is (u, v, radius, strength) or null; [touchVel] in centred
     * units per second.
     */
    fun step(dt: Float, lk: Look, bass: Float, kick: Boolean, kickAmt: Float, imgPxW: Int,
             touch: FloatArray?, touchVel: FloatArray, host: Host) {
        val k = kind ?: return
        val reset = resetPending
        resetPending = false
        if (kick && !reset) seedCount++
        val seedAmt = if (kick && !reset) kickAmt else 0f
        val t = touch ?: NO_TOUCH
        when (k) {
            "rd" -> {
                val p = prog("rd") ?: return
                p.use(); host.prep(p)
                p.f2("uSimSize", w.toFloat(), h.toFloat())
                p.f("uContour", if (shard) 1f else 0f)
                p.f("uLod", max(0f, log2(imgPxW.toFloat() / w)))
                p.f("uGrowth", bass * 0.6f)
                p.f("uSeed", seedCount.toFloat())
                p.f4("uTouch", t[0], t[1], t[2] * 0.6f, t[3])
                // Gray-Scott runs at a fixed step; speed (and bass) set how many steps per second
                stepAcc += dt * 30f * (4f + 12f * lk.liveSpeed * (0.6f + 0.6f * bass))
                var n = if (reset) 1 else floor(stepAcc).toInt().coerceAtMost(24)
                stepAcc -= n
                if (stepAcc > 4f) stepAcc = 0f
                var first = true
                while (n-- > 0) {
                    p.f("uReset", if (reset) 1f else 0f)
                    p.f("uSeedAmt", if (first) seedAmt else 0f)
                    host.bindTex(3, a!!.tex); p.i("uLive", 3)
                    b!!.bind(); host.draw(); swap()
                    first = false
                }
            }
            "fluid" -> {
                val sdt = min(dt, 1f / 20f) * (0.4f + 1.2f * lk.liveSpeed)
                val fp = prog("flow") ?: return
                fp.use(); host.prep(fp)
                fp.f("uDt", sdt); fp.f("uReset", if (reset) 1f else 0f)
                fp.f("uSeed", seedCount.toFloat()); fp.f("uSeedAmt", seedAmt)
                fp.f4("uTouch", t[0], t[1], t[2], t[3]); fp.f2("uTouchVel", touchVel[0], touchVel[1])
                host.bindTex(4, va!!.tex); fp.i("uLive2", 4)
                vb!!.bind(); host.draw(); swapV()
                val ip = prog("ink") ?: return
                ip.use(); host.prep(ip)
                ip.f("uDt", sdt); ip.f("uReset", if (reset) 1f else 0f)
                ip.f("uSmoke", if (shard) 1f else 0f)
                ip.f("uLod", max(0f, log2(imgPxW.toFloat() / w)))
                ip.f4("uTouch", t[0], t[1], t[2], t[3])
                host.bindTex(3, a!!.tex); host.bindTex(4, va!!.tex); ip.i("uLive", 3); ip.i("uLive2", 4)
                b!!.bind(); host.draw(); swap()
            }
            else -> {
                val p = prog("pfx") ?: return
                p.use(); host.prep(p)
                p.f("uDt", min(dt, 1f / 20f) * (0.4f + 1.2f * lk.liveSpeed))
                p.f("uReset", if (reset) 1f else 0f)
                p.f("uSeed", seedCount.toFloat()); p.f("uSeedAmt", seedAmt)
                p.f("uShard", if (shard) 1f else 0f)
                p.f4("uTouch", t[0], t[1], t[2], t[3])
                host.bindTex(3, a!!.tex); p.i("uLive", 3)
                b!!.bind(); host.draw(); swap()
            }
        }
    }

    /** Draws the particles over whatever [target] holds (blended). */
    fun drawParticles(target: Target, imageTex: Int, imgPxW: Int, imgPxH: Int, lk: Look,
                      kick: Float, high: Float, pal: FloatArray, host: Host) {
        if (kind != "particles" || a == null) return
        val p = prog("draw") ?: return
        target.bind()
        p.use()
        host.bindTex(0, imageTex); host.bindTex(3, a!!.tex)
        p.i("uImage", 0); p.i("uLive", 3)
        GLES30.glUniform2i(p.loc("uGrid"), w, h)
        p.f2("uRes", target.w.toFloat(), target.h.toFloat())
        p.f2("uImgSize", imgPxW.toFloat(), imgPxH.toFloat())
        p.f("uFit", lk.artFit)
        p.f("uShard", if (shard) 1f else 0f)
        p.f("uPLod", max(0f, log2(imgPxW.toFloat() / w)))
        p.f("uMaxPoint", maxPoint)
        p.f("uKick", kick); p.f("uHigh", high); p.f("uTint", lk.artTint)
        p.f3v("uPal", pal)
        GLES30.glEnable(GLES30.GL_BLEND)
        if (shard) GLES30.glBlendFunc(GLES30.GL_ONE, GLES30.GL_ONE_MINUS_SRC_ALPHA)
        else GLES30.glBlendFunc(GLES30.GL_ONE, GLES30.GL_ONE)
        GLES30.glDrawArrays(GLES30.GL_POINTS, 0, w * h)
        GLES30.glDisable(GLES30.GL_BLEND)
    }

    private fun log2(x: Float) = (ln(x.toDouble()) / ln(2.0)).toFloat()

    companion object {
        private val NO_TOUCH = floatArrayOf(0f, 0f, 0f, 0f)
    }
}
