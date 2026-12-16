import SwiftUI
import AVFoundation
import PhotosUI

// MARK: - Yasya kamerası
// Sistem kamerası yerine kendi ekranımız: ön kamerada ayna görüntüsü korunur (selfie ters çıkmaz),
// polaroid çerçeve, flaş, kamera çevirme, galeriden seçme.

struct CameraPicker: View {
    var askCaption = false
    var done: (UIImage, String) -> Void
    init(done: @escaping (UIImage) -> Void) { self.done = { img, _ in done(img) } }
    init(caption: Bool, done: @escaping (UIImage, String) -> Void) { askCaption = caption; self.done = done }
    @State private var caption = ""
    @FocusState private var captionFocus: Bool
    @Environment(\.dismiss) var dismiss
    @StateObject private var cam = CameraModel()
    @State private var shot: UIImage?
    @State private var pickerItem: PhotosPickerItem?
    @State private var flashAnim = false

    var body: some View {
        ZStack {
            Color(hex: 0x1C1714).ignoresSafeArea()
            VStack(spacing: 18) {
                // üst çubuk
                HStack {
                    Button { dismiss() } label: { circle("xmark") }
                    Spacer()
                    Text(shot == nil ? "anı yakala" : (askCaption ? "bir not ekle" : "nasıl olmuş?")).font(.pop(15, .heavy)).foregroundStyle(Color.kraft)
                    Spacer()
                    if shot == nil {
                        Button { cam.flash.toggle() } label: { circle(cam.flash ? "bolt.fill" : "bolt.slash.fill", on: cam.flash) }
                    } else { Color.clear.frame(width: 44, height: 44) }
                }
                .padding(.horizontal, 18)

                // polaroid çerçeveli vizör
                VStack(spacing: 0) {
                    ZStack {
                        if let shot {
                            Image(uiImage: shot).resizable().scaledToFill()
                        } else if cam.authorized {
                            CameraPreview(session: cam.session, mirrored: cam.front)
                        } else {
                            VStack(spacing: 8) {
                                Image(systemName: "camera.fill").font(.system(size: 30))
                                Text(cam.denied ? "Kamera izni kapalı. Ayarlar → Yasya → Kamera" : "Kamera açılıyor…").font(.pop(13, .semibold)).multilineTextAlignment(.center)
                            }
                            .foregroundStyle(Color.mute).padding()
                        }
                        if flashAnim { Color.white.transition(.opacity) }
                    }
                    .frame(maxWidth: .infinity).aspectRatio(3 / 4, contentMode: .fit)
                    .clipped()
                    HStack {
                        if shot != nil && askCaption {
                            // not: polaroidin altına, el yazısı gibi
                            TextField("not ekle…", text: $caption).font(.pop(15, .semibold).italic()).foregroundStyle(Color.ink)
                                .focused($captionFocus).submitLabel(.done)
                        } else {
                            Text(Date().formatted(.dateTime.day().month(.wide).locale(Locale(identifier: "tr_TR"))))
                                .font(.pop(14, .semibold)).italic().foregroundStyle(Color.ink)
                        }
                        Spacer()
                        Image(systemName: "heart.fill").font(.system(size: 12)).foregroundStyle(Color.burg)
                    }
                    .padding(.horizontal, 6).padding(.top, 10).padding(.bottom, 4)
                }
                .padding(10).padding(.bottom, 8)
                .background(Color(hex: 0xFBF8F1))
                .rotationEffect(.degrees(shot == nil ? 0 : -2))
                .padding(.horizontal, 22)
                .animation(.spring(response: 0.35), value: shot == nil)

                Spacer(minLength: 0)

                // alt düğmeler
                if shot == nil {
                    HStack {
                        PhotosPicker(selection: $pickerItem, matching: .images) { circle("photo.on.rectangle", size: 52) }
                        Spacer()
                        Button { capture() } label: {
                            ZStack {
                                Circle().fill(Color(hex: 0xFBF8F1)).frame(width: 78, height: 78)
                                Circle().stroke(Color.burg, lineWidth: 5).frame(width: 66, height: 66)
                            }
                        }
                        .disabled(!cam.ready)
                        Spacer()
                        Button { cam.flip() } label: { circle("arrow.triangle.2.circlepath.camera", size: 52) }
                    }
                    .padding(.horizontal, 34)
                } else {
                    HStack(spacing: 12) {
                        Button { withAnimation { shot = nil } } label: {
                            Label("Tekrar", systemImage: "arrow.counterclockwise").font(.pop(15, .bold))
                                .frame(maxWidth: .infinity).frame(height: 54)
                                .foregroundStyle(Color.kraft).overlay(Capsule().stroke(Color.kraft, lineWidth: 2))
                        }
                        Button { if let shot { done(shot, caption.trimmingCharacters(in: .whitespaces)); dismiss() } } label: {
                            Label(askCaption ? "Gönder" : "Bunu kullan", systemImage: askCaption ? "paperplane.fill" : "checkmark").font(.pop(15, .bold))
                                .frame(maxWidth: .infinity).frame(height: 54)
                                .foregroundStyle(.white).background(Color.burg, in: Capsule())
                        }
                    }
                    .padding(.horizontal, 22)
                }
            }
            .padding(.vertical, 12)
        }
        .statusBarHidden()
        .task { await cam.start() }
        .onDisappear { cam.stop() }
        .onChange(of: pickerItem) { _, item in
            Task { if let d = try? await item?.loadTransferable(type: Data.self), let img = UIImage(data: d) { withAnimation { shot = img } } }
        }
    }

    func circle(_ icon: String, on: Bool = false, size: CGFloat = 44) -> some View {
        Image(systemName: icon).font(.system(size: size * 0.38, weight: .semibold))
            .foregroundStyle(on ? Color.ink : Color.kraft)
            .frame(width: size, height: size)
            .background(on ? Color(hex: 0xF2C94C) : Color.white.opacity(0.1), in: Circle())
    }

    func capture() {
        Sound.tap()
        withAnimation(.easeOut(duration: 0.08)) { flashAnim = true }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { withAnimation { flashAnim = false } }
        cam.capture { img in withAnimation(.spring(response: 0.35)) { shot = img } }
    }
}

/// Önizleme katmanı
struct CameraPreview: UIViewRepresentable {
    let session: AVCaptureSession
    var mirrored: Bool
    final class PV: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var layerP: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    }
    func makeUIView(context: Context) -> PV {
        let v = PV()
        v.layerP.session = session
        v.layerP.videoGravity = .resizeAspectFill
        return v
    }
    func updateUIView(_ v: PV, context: Context) {
        if let c = v.layerP.connection, c.isVideoMirroringSupported {
            c.automaticallyAdjustsVideoMirroring = false
            c.isVideoMirrored = mirrored
        }
    }
}

@MainActor
final class CameraModel: NSObject, ObservableObject, AVCapturePhotoCaptureDelegate {
    let session = AVCaptureSession()
    private let output = AVCapturePhotoOutput()
    private var input: AVCaptureDeviceInput?
    private let queue = DispatchQueue(label: "yasya.camera")
    @Published var authorized = false
    @Published var denied = false
    @Published var ready = false
    @Published var front = true          // anı için varsayılan: ön kamera
    @Published var flash = false
    private var completion: ((UIImage) -> Void)?

    func start() async {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: authorized = true
        case .notDetermined: authorized = await AVCaptureDevice.requestAccess(for: .video)
        default: authorized = false
        }
        denied = !authorized
        guard authorized else { return }
        configure()
    }

    private func configure() {
        let pos: AVCaptureDevice.Position = front ? .front : .back
        let session = self.session, output = self.output
        let old = input
        queue.async {
            session.beginConfiguration()
            session.sessionPreset = .photo
            if let old { session.removeInput(old) }
            guard let dev = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: pos),
                  let inp = try? AVCaptureDeviceInput(device: dev), session.canAddInput(inp) else { session.commitConfiguration(); return }
            session.addInput(inp)
            if !session.outputs.contains(output), session.canAddOutput(output) { session.addOutput(output) }
            session.commitConfiguration()
            if !session.isRunning { session.startRunning() }
            Task { @MainActor in self.input = inp; self.ready = true }
        }
    }

    func flip() { front.toggle(); ready = false; configure() }
    func stop() { let s = session; queue.async { if s.isRunning { s.stopRunning() } } }

    func capture(_ done: @escaping (UIImage) -> Void) {
        completion = done
        let settings = AVCapturePhotoSettings()
        if output.supportedFlashModes.contains(.on) { settings.flashMode = flash ? .on : .off }
        output.capturePhoto(with: settings, delegate: self)
    }

    nonisolated func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?) {
        guard let data = photo.fileDataRepresentation(), let img = UIImage(data: data) else { return }
        Task { @MainActor in
            // ön kamera: önizlemede gördüğün gibi (ayna) kaydet
            let out = self.front ? img.mirroredHorizontally() : img.normalized()
            self.completion?(out)
            self.completion = nil
        }
    }
}

extension UIImage {
    /// Yönü düzeltilmiş kopya (EXIF yönünü piksellere işler)
    func normalized() -> UIImage {
        if imageOrientation == .up { return self }
        let r = UIGraphicsImageRenderer(size: size, format: { let f = UIGraphicsImageRendererFormat(); f.scale = scale; return f }())
        return r.image { _ in draw(in: CGRect(origin: .zero, size: size)) }
    }
    /// Yatayda aynala (önce yönü düzelt)
    func mirroredHorizontally() -> UIImage {
        let up = normalized()
        let f = UIGraphicsImageRendererFormat(); f.scale = up.scale
        return UIGraphicsImageRenderer(size: up.size, format: f).image { ctx in
            ctx.cgContext.translateBy(x: up.size.width, y: 0)
            ctx.cgContext.scaleBy(x: -1, y: 1)
            up.draw(in: CGRect(origin: .zero, size: up.size))
        }
    }
}
