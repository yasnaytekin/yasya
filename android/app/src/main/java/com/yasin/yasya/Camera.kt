package com.yasin.yasya

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Matrix
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.Icon
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import kotlin.math.max
import kotlin.math.min

/**
 * Yasya kamerası: sistem kamerası yerine kendi ekranımız. Ön kamerada gördüğün (aynalı) görüntü kaydedilir,
 * polaroid çerçeve, flaş, kamera çevirme, galeriden seçme, "Tekrar / Bunu kullan".
 */
@Composable fun YasyaCamera(onClose: () -> Unit, onPhoto: (Bitmap, String) -> Unit) {
    val ctx = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var granted by remember { mutableStateOf(ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) }
    var denied by remember { mutableStateOf(false) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it; denied = !it }
    LaunchedEffect(Unit) { if (!granted) ask.launch(Manifest.permission.CAMERA) }

    var front by remember { mutableStateOf(true) }
    var flash by remember { mutableStateOf(false) }
    var shot by remember { mutableStateOf<Bitmap?>(null) }
    var busy by remember { mutableStateOf(false) }
    var blink by remember { mutableStateOf(false) }
    var caption by remember { mutableStateOf("") }
    val blinkA by animateFloatAsState(if (blink) 1f else 0f, label = "blink")
    val capture = remember { ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY).build() }
    val previewView = remember { PreviewView(ctx).apply { scaleType = PreviewView.ScaleType.FILL_CENTER; implementationMode = PreviewView.ImplementationMode.COMPATIBLE } }

    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) scope.launch { loadBitmap(ctx, uri)?.let { shot = it } }
    }

    // kamerayı bağla
    LaunchedEffect(granted, front) {
        if (!granted) return@LaunchedEffect
        val provider = withContext(Dispatchers.IO) { ProcessCameraProvider.getInstance(ctx).get() }
        val preview = Preview.Builder().build().also { it.setSurfaceProvider(previewView.surfaceProvider) }
        val selector = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
        runCatching {
            provider.unbindAll()
            provider.bindToLifecycle(owner, if (provider.hasCamera(selector)) selector else CameraSelector.DEFAULT_BACK_CAMERA, preview, capture)
        }.onFailure { Model.error = "Kamera açılamadı: ${it.message}" }
    }
    DisposableEffect(Unit) { onDispose { runCatching { ProcessCameraProvider.getInstance(ctx).get().unbindAll() } } }
    BackHandler { if (shot != null) shot = null else onClose() }

    Column(Modifier.fillMaxSize().background(Color(0xFF1C1714)).windowInsetsPadding(WindowInsets.safeDrawing).imePadding()
        .padding(top = 8.dp, bottom = 20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp), verticalAlignment = Alignment.CenterVertically) {
            CamButton(Icons.Filled.Close) { onClose() }
            Spacer(Modifier.weight(1f))
            T(if (shot == null) "anı yakala" else "bir not ekle", 15, FontWeight.ExtraBold, C.kraft)
            Spacer(Modifier.weight(1f))
            if (shot == null) CamButton(if (flash) Icons.Filled.FlashOn else Icons.Filled.FlashOff, on = flash) { flash = !flash }
            else Spacer(Modifier.size(44.dp))
        }
        // polaroid vizör: ekrana sığacak kadar büyür, düğmeleri aşağı itmez
        Box(Modifier.weight(1f).fillMaxWidth().padding(horizontal = 22.dp, vertical = 14.dp), contentAlignment = Alignment.Center) {
            Column(Modifier.rotate(if (shot == null) 0f else -2f).background(Color(0xFFFBF8F1)).padding(10.dp).padding(bottom = 6.dp)) {
                Box(Modifier.weight(1f, fill = false).aspectRatio(3f / 4f, matchHeightConstraintsFirst = true).background(Color.Black), contentAlignment = Alignment.Center) {
                    val s = shot
                    when {
                        s != null -> Image(s.asImageBitmap(), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                        granted -> AndroidView({ previewView }, Modifier.fillMaxSize())
                        else -> T(if (denied) "Kamera izni kapalı. Ayarlar → Uygulamalar → Yasya → İzinler" else "Kamera açılıyor…", 13, FontWeight.SemiBold, C.mute,
                            Modifier.padding(20.dp))
                    }
                    if (blinkA > 0f) Box(Modifier.fillMaxSize().background(Color.White.copy(alpha = blinkA)))
                    if (busy) androidx.compose.material3.CircularProgressIndicator(color = Color.White, modifier = Modifier.size(32.dp))
                }
                Row(Modifier.padding(start = 6.dp, end = 6.dp, top = 10.dp).heightIn(min = 26.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (shot != null) {
                        // not: polaroidin altına el yazısı gibi
                        androidx.compose.foundation.text.BasicTextField(caption, { caption = it.take(120) }, singleLine = true,
                            textStyle = pop(15.sp, FontWeight.SemiBold, C.ink).copy(fontStyle = androidx.compose.ui.text.font.FontStyle.Italic),
                            modifier = Modifier.weight(1f),
                            decorationBox = { inner -> Box { if (caption.isEmpty()) T("not ekle…", 15, FontWeight.SemiBold, C.mute); inner() } })
                    } else {
                        T(LocalDate.now(ISTANBUL).format(DateTimeFormatter.ofPattern("d MMMM", TR)), 14, FontWeight.SemiBold, C.ink, Modifier.weight(1f))
                    }
                    Icon(Icons.Filled.Favorite, null, tint = C.burg, modifier = Modifier.size(14.dp))
                }
            }
        }
        if (shot == null) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 34.dp), verticalAlignment = Alignment.CenterVertically) {
                CamButton(Icons.Outlined.PhotoLibrary, size = 52.dp) { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
                Spacer(Modifier.weight(1f))
                Box(Modifier.size(76.dp).clip(CircleShape).background(Color(0xFFFBF8F1)).tap("kamera.cek") {
                    if (!granted || busy) return@tap
                    busy = true; blink = true
                    capture.flashMode = if (flash && !front) ImageCapture.FLASH_MODE_ON else ImageCapture.FLASH_MODE_OFF
                    capture.takePicture(ContextCompat.getMainExecutor(ctx), object : ImageCapture.OnImageCapturedCallback() {
                        override fun onCaptureSuccess(image: ImageProxy) {
                            val mirror = front
                            scope.launch {
                                shot = withContext(Dispatchers.Default) { image.use { it.toUpright(mirror) } }
                                busy = false; blink = false
                            }
                        }
                        override fun onError(e: ImageCaptureException) { busy = false; blink = false; Model.error = "Çekilemedi: ${e.message}" }
                    })
                }, contentAlignment = Alignment.Center) {
                    Box(Modifier.size(64.dp).border(5.dp, C.burg, CircleShape))
                }
                Spacer(Modifier.weight(1f))
                CamButton(Icons.Filled.Cameraswitch, size = 52.dp) { front = !front }
            }
        } else {
            Row(Modifier.fillMaxWidth().padding(horizontal = 22.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.weight(1f).height(54.dp).clip(RoundedCornerShape(50)).border(2.dp, C.kraft, RoundedCornerShape(50)).tap { shot = null },
                    contentAlignment = Alignment.Center) { T("Tekrar", 15, FontWeight.Bold, C.kraft) }
                Box(Modifier.weight(1f).height(54.dp).clip(RoundedCornerShape(50)).background(C.burg).tap { shot?.let { onPhoto(it, caption.trim()) } },
                    contentAlignment = Alignment.Center) { T("Gönder", 15, FontWeight.Bold, Color.White) }
            }
        }
    }
}

@Composable private fun CamButton(icon: ImageVector, on: Boolean = false, size: Dp = 44.dp, onClick: () -> Unit) {
    Box(Modifier.size(size).clip(CircleShape).background(if (on) Color(0xFFF2C94C) else Color.White.copy(alpha = 0.1f)).tap(onClick = onClick),
        contentAlignment = Alignment.Center) {
        Icon(icon, null, tint = if (on) C.ink else C.kraft, modifier = Modifier.size(size * 0.42f))
    }
}

/** Kameradan gelen kareyi dik çevir; ön kamerada önizlemedeki gibi aynala */
fun ImageProxy.toUpright(mirror: Boolean): Bitmap {
    val src = toBitmap()
    val m = Matrix().apply {
        postRotate(imageInfo.rotationDegrees.toFloat())
        if (mirror) postScale(-1f, 1f)
    }
    return Bitmap.createBitmap(src, 0, 0, src.width, src.height, m, true)
}

/** Galeriden gelen resmi EXIF yönüne göre düz çevirip yükle */
suspend fun loadBitmap(c: android.content.Context, uri: Uri): Bitmap? = withContext(Dispatchers.IO) {
    runCatching {
        val opts = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
        c.contentResolver.openInputStream(uri)!!.use { android.graphics.BitmapFactory.decodeStream(it, null, opts) }
        var sample = 1
        while (max(opts.outWidth, opts.outHeight) / (sample * 2) >= 1600) sample *= 2
        val src = c.contentResolver.openInputStream(uri)!!.use {
            android.graphics.BitmapFactory.decodeStream(it, null, android.graphics.BitmapFactory.Options().apply { inSampleSize = sample })
        }!!
        val rot = c.contentResolver.openInputStream(uri)!!.use { ExifInterface(it).rotationDegrees }
        if (rot == 0) src else Bitmap.createBitmap(src, 0, 0, src.width, src.height, Matrix().apply { postRotate(rot.toFloat()) }, true)
    }.getOrNull()
}

/** Uzun kenar 1600, %82 JPEG, base64 */
suspend fun Bitmap.toJpegBase64(): Triple<String, Int, Int> = withContext(Dispatchers.Default) {
    val s = min(1f, 1600f / max(width, height))
    val bmp = if (s < 1f) Bitmap.createScaledBitmap(this@toJpegBase64, (width * s).toInt(), (height * s).toInt(), true) else this@toJpegBase64
    val out = ByteArrayOutputStream(); bmp.compress(Bitmap.CompressFormat.JPEG, 82, out)
    Triple(Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP), bmp.width, bmp.height)
}
