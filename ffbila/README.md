# FFBila 0.3.0 · SDK giọng nói tiếng Việt

[Studio, CLI hai giọng và khôi phục nguyên bản](LOCAL.md) · Các API 0.2 bên dưới vẫn hoạt động.
Chạy các lệnh từ thư mục `ffbila/`. Cần Node.js 22+ và FFmpeg trong PATH cho STT và kiểm thử. Không cần npm install.

```sh
node cli.mjs encode "Việt"
node --test test.mjs
python -m http.server 8080 --bind 127.0.0.1
```

Mở [phòng thử](http://127.0.0.1:8080). Trang dùng Web Speech của trình duyệt, cần quyền micro và giọng vi-VN cho chức năng tương ứng. Trình duyệt có thể dùng dịch vụ mạng. SDK bên dưới dùng các tiến trình tại máy. FFBila không tự tải mô hình.

## Hai chiều dùng chung

- STT nhận tệp cục bộ qua FFmpeg, chuyển thành mono Float32 LE 16 kHz theo luồng, gửi tới TinyASR tiếng Việt rồi thêm mốc thời gian từng từ vào gói biểu diễn.
- TTS nhận chuỗi hoặc gói STT. SDK giải vòng và CVNSS, đối chiếu với bản NFC trước khi gửi Quốc ngữ cho CIT hoặc Backbone. Nếu khác, dùng bản NFC. Ví dụ chuỗi gốc “Vidf” có thể bị hiểu là “Việt”.
- Lớp trit biểu diễn chữ. Việc nhận dạng âm thanh và tạo dạng sóng vẫn do mô hình ngoài đảm nhiệm. Các trường text, words và mã chuyển đổi đều có thể chứa dữ liệu riêng tư.

```js
import {FFBila, cit} from './sdk.mjs'
const sdk = new FFBila(cit('Minh Đức'))
import {writeFile} from 'node:fs/promises'
const packet = await sdk.recognize('thu.wav')
console.log(packet.text, packet.words)
const {wav} = await sdk.synthesize(packet)
await writeFile('doc-lai.wav', wav, {flag:'wx'})
```

## Đọc thành WAV

Mở [CIT Voice Studio](https://github.com/Cuongyd196/cit-voice-studio), chọn và tải mô hình hỗ trợ tiếng Việt trong ứng dụng. Tra voice_id thực tế ở [danh sách giọng](http://127.0.0.1:8001/voices). Nếu bật xác thực, đặt biến môi trường CIT_API_KEY. Dùng giọng có quyền sử dụng. Với [Backbone](https://github.com/xulytiengviet/Backbone), khởi động dịch vụ có mô hình thật trước khi gọi.

```sh
node cli.mjs tts cit "Minh Đức" cit.wav "Tôi yêu tiếng Việt."
node cli.mjs tts backbone - backbone.wav "Xin chào Bến Tre!"
```

CIT dùng POST /api/tts/generate trên cổng 8001. Backbone dùng POST /v1/tts trên cổng 8765, dấu trừ chọn giọng mặc định, SDK tự chia câu tối đa 240 ký tự Unicode mỗi lượt. SDK chỉ nhận WAV tối đa 128 MiB. Không ghi đè tệp. Ghi rõ giọng do AI tạo khi công bố.

## Nhận dạng tệp với TinyASR

Ví dụ Linux x86-64 hoặc WSL2, cần Rust hỗ trợ edition 2024 và trình biên dịch C. Đặt [voice](https://github.com/cryptofundsasia-code/voice) bên ngoài kho FFBila. Thay đường dẫn ASR và VAD bằng tệp thật của cùng bản TinyASR, chọn mô hình chứa mã vi.

```sh
git clone --depth 1 https://github.com/cryptofundsasia-code/voice ../../voice
cargo build --manifest-path ../../voice/Cargo.toml --release --features c-api
cc -O2 -I../../voice/include tiny-vi.c ../../voice/target/release/libtinyasr.a -ldl -lpthread -lm -o tiny-vi
export FFBILA_ASR=/models/vi.tzf
export FFBILA_VAD=/models/silero.vad
node cli.mjs stt thu.wav > thu.json
```

FFBILA_BRIDGE có thể trỏ đến đường dẫn tuyệt đối của tiny-vi. Trên Windows dùng bản biên dịch cho Windows hoặc chạy cả chuỗi trong WSL2. Chỉ xử lý tệp tin cậy. Chia bản ghi dài trước khi vượt 8 MiB JSON nhận dạng hoặc 65.536 đơn vị UTF-16 văn bản một lượt.

## Quy ước số

Theo [CVNSS4.0-CIR](https://github.com/xulytiengviet/CVNSS4.0-CIR), mỗi byte UTF-8 của CVNSS tách thành thương và dư khi chia 27. Bảng chữ số gồm 0–9 và A–Q. Mỗi chữ số d có ba trit, từ cao đến thấp, bằng ba chữ số cơ số 3 của d trừ 1 ở từng vị trí. Ô vòng bằng (28d + 81p) mod 108, với pha p lần lượt 0 và 1 trong cặp. Kiểm tra pha và miền byte khi giải mã.

Ví dụ **Việt** → **Vidf** → **353O3J3L** → 24 trit. Vòng tương ứng là [84, 5, 84, 105, 84, 73, 84, 21]. Hàm dotIR(packet, x) trong core.mjs tạo JSON bila.dot.v1 cho [BilaRuntime](https://github.com/xulytiengviet/BilaRuntime), cần một số INT8 ứng với mỗi trit.

## Phạm vi kiểm thử

Bộ thử kiểm tra 108 ô, sáu thanh, ngoại lệ giải mã, giao thức HTTP, FFmpeg thật với bộ nhận dạng giả lập và chuỗi sinh token → giải mã → PCM với engine kiểm thử. Cầu C đã kiểm tra biên dịch với tinyasr.h. Chưa đo WER, tốc độ, chất lượng giọng, hoặc xác nhận mô hình chạy xuyên suốt trên Windows. Xem [giấy phép](THIRD-PARTY-NOTICES.md).

## Một điểm vào cho ứng dụng

Dùng `sdk.mjs` cho Node.js 22+ và trình duyệt hiện đại. Giữ các tệp core.mjs, cvnss.js, phones.tsv cùng thư mục. Node cần thêm voice.mjs cho TinyASR và CIT. Tải bảng B27-G2P một lần mỗi phiên. Trường units có word, offset UTF-16 trong spoken, code và phone nếu có. Số và từ ngoài bảng được giữ nguyên và đánh dấu unknown. Mã tra bảng có thể khác bản mã 5.1 do chọn cách đọc mặc định. Không dùng để kết luận phương ngữ.

### Backbone

Từ kho [Backbone](https://github.com/xulytiengviet/Backbone/tree/main/sdk/web), cài các gói theo hướng dẫn của máy chủ và chạy ví dụ PowerShell với pack Hybrid đã có trên PC.

```powershell
python sdk/web/serve.py --model "D:\Models\Backbone-Hybrid.bbm" --allow-origin http://127.0.0.1:8080
```

Mở phòng thử cục bộ tại địa chỉ trên, chọn Backbone, nhập token phiên do máy chủ in ra rồi tải danh sách giọng. Nếu dùng Pages, thay origin bằng https://xulytiengviet.github.io nếu tin cậy tất cả trang cùng origin. Trình duyệt có thể giới hạn truy cập mạng cục bộ. Ưu tiên chạy tại máy. CLI đọc token từ BACKBONE_WEB_TOKEN. Không lưu token vào mã nguồn, URL hoặc localStorage.

```js
import { FFBila, backbone } from './sdk.mjs'
const sdk = new FFBila(backbone(process.env.BACKBONE_WEB_TOKEN))
const control = new AbortController()
for await (const {index,pcm,rate,wav} of sdk.stream('Tôi yêu tiếng Việt. Xin chào!', {signal:control.signal})) {
  console.log(index, pcm.length, rate, wav.length)
}
```

stream() tạo từng đoạn theo nhu cầu bên đọc. Mỗi đoạn chờ một WAV đầy đủ. synthesize() ghép tối đa 32 triệu mẫu, không đổi sample rate. Dừng bằng control.abort(). CIT chỉ kiểm tra hủy giữa các bước. Runtime trả WAV PCM16 mono. Web Speech dùng giọng hệ thống, không xuất WAV.

### Hợp đồng engine

- Engine tích hợp cung cấp render(front, options) → {pcm, rate}. Backbone v1 nhận Quốc ngữ đã chuẩn hóa, tự xử lý âm vị, mô hình ngôn ngữ, giải mã âm học và vocoder trong runtime. Không cung cấp token nội bộ qua HTTP. G2P ở phía SDK dùng để kiểm tra và làm đầu vào cho engine tách lớp.
- Với engine tách lớp, dùng new FFBila({generate, acoustic, vocoder}). SDK gọi tuần tự generate(front, options) → tokens, acoustic(tokens, options) → frames, vocoder(frames, options) → {pcm, rate}. Các hàm có thể bất đồng bộ. front có phones, units, cvnss, weights, ring và spoken. options có voice, index và signal. PCM là Float32Array mono, rate là Hz. Callback onStage nhận {name,index}. Engine tự quản lý tensor, trọng số và trạng thái giữa các đoạn.
- Mã nguồn này không kèm trọng số hoặc mô hình tách lớp đã huấn luyện. Xem test.mjs để kiểm tra thứ tự gọi bằng dữ liệu mẫu. Không có phép đo độ trễ hoặc chất lượng tiếng nói thật.
