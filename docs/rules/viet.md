# Ma Sói Việt: luật của app

Ma Sói Việt là bộ luật thứ ba của app, cạnh Ma Sói Cổ điển (Ultimate Werewolf,
[classic.md](classic.md)) và Ma Sói Một Đêm ([one-night.md](one-night.md)). Đây là cách chơi phổ
biến ở Việt Nam, **tổng hợp từ internet**; nhóm chốt các điểm còn mơ hồ ngày **29/11/2026**. App dùng chung engine với Ma Sói Cổ điển
(`rules: 'viet'`): ban đêm vẫn gọi lần lượt từng vai, có người dẫn truyện đọc.

- Phòng mới mặc định là **Ma Sói Việt**, **app tự dẫn**, **chia vai tự động** và **bỏ phiếu
  nhanh**.
- Mã luật: `VIET-…`. Chỗ app tự quyết thì ghi **[AD]**.

---

## 1. Chia vai

- **VIET-SETUP-01**: Số lá bằng số người nhận bài. Phải có ít nhất 1 Sói, và tổng số lá Sói (Sói,
  Sói nguyền) **ít hơn nửa** số người. Mỗi vai đặc biệt có 1 lá.
- **VIET-SETUP-02** (chia vai tự động, bật sẵn):
  - Luôn có 1 Tiên tri và 1 Bảo vệ.
  - Sói: 1 con tới 6 người, 2 con từ 7, 3 con từ 10, 4 con từ 14. **[AD]** Từ 17 người: 5 con.
  - Thêm Phù thuỷ từ 6 người, Thợ săn từ 8, Kẻ chán đời từ 9, Pháp sư câm từ 12.
  - Còn lại là Dân làng.
  - **[AD]** Dưới 5 người: 3 người có Sói, Tiên tri, Bảo vệ; 4 người thêm 1 Dân làng.
  - Thần tình yêu, Già làng, Sói nguyền, Bán sói không có trong bộ tự động. Muốn dùng thì tắt
    "Chia vai tự động" rồi tự chọn.
- Bộ tự động tính theo số người lúc chia bài, nên người vào sau vẫn được tính.

## 2. Vai

| Mã            | Tên           | Phe    | Năng lực                                                                                                 |
| ------------- | ------------- | ------ | -------------------------------------------------------------------------------------------------------- |
| `werewolf`    | Sói           | Sói    | Mỗi đêm cùng bầy chọn người để cắn.                                                                      |
| `cursed-wolf` | Sói nguyền    | Sói    | Cắn cùng bầy. Một lần trong ván được nguyền nạn nhân thành Sói thay vì giết.                             |
| `villager`    | Dân làng      | Làng   | Không có năng lực.                                                                                       |
| `seer`        | Tiên tri      | Làng   | Mỗi đêm soi 1 người: có phải Sói không.                                                                  |
| `bodyguard`   | Bảo vệ        | Làng   | Mỗi đêm che 1 người khỏi Sói, **được tự bảo vệ**, không chọn một người 2 đêm liền.                       |
| `witch`       | Phù thuỷ      | Làng   | Biết ai bị cắn. **1 bình cứu và 1 bình độc**, mỗi bình dùng một lần, mỗi đêm tối đa một bình.            |
| `hunter`      | Thợ săn       | Làng   | Khi chết được bắn ngay 1 người, **trừ khi chết vì thuốc độc**.                                           |
| `elder`       | Già làng      | Làng   | Chịu được lần đầu bị Sói cắn. Độc, treo cổ, súng vẫn giết được.                                          |
| `cupid`       | Thần tình yêu | Làng   | Đêm đầu ghép đôi 2 người (được chọn chính mình).                                                         |
| `half-wolf`   | Bán sói       | Làng   | Bị Sói cắn thì không chết mà thành Sói.                                                                  |
| `spellcaster` | Pháp sư câm   | Làng   | Mỗi đêm yểm bùa 1 người: hôm sau không được nói nhưng vẫn bỏ phiếu. Không chọn một người **2 đêm liền**. |
| `tanner`      | Kẻ chán đời   | Thứ ba | Chỉ thắng khi **bị dân làng treo cổ**.                                                                   |

Tên tiếng Việt **Kẻ chán đời** (Tanner) và **Pháp sư câm** (Spellcaster) dùng cho cả ba bộ luật.

## 3. Ban đêm

- **VIET-NIGHT-01** (thứ tự gọi): Thần tình yêu (chỉ đêm 1) → Bảo vệ → Sói → Sói nguyền → Phù
  thuỷ → Tiên tri → Pháp sư câm. Già làng và Bán sói không thức dậy. Mỗi lượt dài cố định, ai cũng
  bấm điện thoại để không lộ vai (giống AD của Ma Sói Cổ điển).
- **VIET-NIGHT-02**: Sói cắn **từ đêm 1**. Sói không cần chọn trùng: người được nhiều Sói chọn
  nhất bị cắn; **[AD]** hoà thì app bốc ngẫu nhiên.
- **VIET-NIGHT-03**: Phù thuỷ thấy người Sói đã chọn, **kể cả khi người đó được Bảo vệ canh** (có
  thể cứu thừa, bình vẫn mất).
- **VIET-NIGHT-04** (giải quyết cú cắn, theo thứ tự): được Bảo vệ canh → thoát; được Phù thuỷ cứu
  → thoát; Già làng còn mạng phụ → mất mạng phụ, sống; bị Sói nguyền chọn nguyền → thành Sói; là
  Bán sói → thành Sói; còn lại → chết.
- **[AD]** Bảo vệ cũng chặn được thuốc độc của Phù thuỷ (như Ma Sói Cổ điển).

### Từng vai

- **VIET-R-WITCH-01**: 1 bình cứu (cứu được chính mình) và 1 bình độc. Hết cả hai thì vẫn được gọi
  nhưng không làm gì.
- **VIET-R-BG-01**: Bảo vệ được chọn chính mình; không chọn cùng một người 2 đêm liền.
- **VIET-R-HUNTER-01**: Thợ săn chết vì độc thì không được bắn. Chết vì Sói, treo cổ, súng hay chết
  theo người yêu thì được bắn.
- **VIET-R-ELDER-01**: Lần đầu bị cắn, Già làng mất mạng phụ và biết điều đó (sổ tay). Nếu Sói
  nguyền chọn nguyền đúng Già làng lần đầu: Già làng chỉ mất mạng phụ, **không** thành Sói, Sói
  nguyền **giữ lại** lời nguyền.
- **VIET-R-CURSED-WOLF-01**: Sau lượt Sói, Sói nguyền được hỏi có nguyền nạn nhân không. Lời nguyền
  chỉ mất khi nạn nhân thật sự thành Sói; nạn nhân được cứu hoặc là Già làng còn mạng thì giữ lại.
  **[AD]** Khi bầy cắn 2 người, chỉ người đầu tiên được hỏi.
- **VIET-R-HALF-WOLF-01**: Bán sói bị cắn (không được che, không được cứu) thì thành Sói.
- **VIET-R-TURN-01** (người thành Sói): sáng hôm sau biết mình đã thành Sói và biết mặt cả bầy; cả
  bầy cũng biết thêm thành viên mới. Từ đêm sau thức dậy và cắn cùng bầy. **Mất năng lực cũ**
  (Tiên tri, Bảo vệ… không được gọi nữa; Thợ săn đã thành Sói chết thì không được bắn). Tiên tri soi người này thấy là Sói. Thắng thua tính theo
  phe Sói.
- **VIET-R-CUPID-01**: Thần tình yêu được ghép chính mình. **[AD]** Hết giờ mà chưa chọn đủ 2 người
  thì ván không có đôi tình nhân.
- **VIET-R-CUPID-02**: Đôi tình nhân biết nhau **và biết vai của nhau** (sáng sau đêm 1). Một người
  chết thì người kia chết theo ngay ("chết theo người yêu", công khai).
- **VIET-R-CUPID-03**: Đôi tình nhân **khác phe** (tính theo phe hiện tại, nên có thể thay đổi khi
  một người thành Sói) là **phe thứ ba**: chỉ thắng khi hai người họ là hai người cuối cùng còn
  sống. Cùng phe thì thắng thua theo phe đó.
- **VIET-R-MUTE-01**: Pháp sư câm không chọn cùng một người 2 đêm liền (được chọn lại sau đó).
- **VIET-R-TANNER-01**: Kẻ chán đời bị treo cổ thì ván kết thúc ngay, chỉ Kẻ chán đời thắng. Chết
  ban đêm thì không thắng, ván chơi tiếp.

## 4. Ban ngày

- Sáng ra công bố người chết đêm qua. Lộ vai theo lựa chọn của phòng: vai / chỉ phe / không (**mặc định: không**, hết ván mới lật tất cả).
- **VIET-DAY-01** (bỏ phiếu nhanh, bật sẵn):
  - Thảo luận theo "Thời gian mỗi ngày". Quá nửa số người còn sống bấm **"Bỏ phiếu ngay"** thì bỏ
    phiếu sớm. Chủ phòng cũng có thể mở hoặc chốt phiếu.
  - Bỏ phiếu **công khai** (45 giây): mỗi người chọn 1 người khác để treo cổ, hoặc **Bỏ qua**. Ai
    cũng thấy ai đang bầu ai; đổi ý được tới khi chốt.
  - Người nhiều phiếu nhất bị **treo cổ**. Hoà ở vị trí cao nhất, hoặc số Bỏ qua **bằng hoặc nhiều
    hơn** số phiếu cao nhất: không ai bị treo. Không bầu kịp tính là Bỏ qua.
  - Mỗi ngày bỏ phiếu một lần, xong thì sang đêm.
  - Người bị Pháp sư câm yểm bùa vẫn được bỏ phiếu.
- Tắt "Bỏ phiếu nhanh" thì dùng cách của Ultimate Werewolf (đề cử, ủng hộ, bào chữa, giữ/treo).

## 5. Thắng thua

- Phe Làng thắng khi mọi Sói (kể cả người đã thành Sói) đã chết.
- Phe Sói thắng khi số Sói còn sống không ít hơn số người còn lại. Nếu đôi tình nhân khác phe còn
  sống, Sói (không tính người yêu là Sói) phải không ít hơn mọi người còn lại.
- Kẻ chán đời và đôi tình nhân khác phe: xem VIET-R-TANNER-01 và VIET-R-CUPID-03.
- Hết ván: lộ vai tất cả, có "Diễn biến" (ai nguyền, ai thành Sói, ai bầu ai).

## 6. Chưa làm (ghi lại để sau)

- **Sói Tiên tri**: mỗi đêm soi vai của 1 người, cả bầy cùng biết; chỉ được cắn khi là Sói cuối
  cùng. Còn phải quyết: có thức cùng bầy và biết mặt bầy không.
- **Thầy đồng**: mỗi đêm gọi hồn 1 người đã chết để nói chuyện riêng tới sáng. Còn phải quyết: gọi
  lại cùng một người nhiều đêm được không, và chơi trực tiếp thì nói chuyện bằng gì (ví dụ chat
  trong app giữa Thầy đồng và người chết).
- **Thám tử**: mỗi đêm chọn 2 người để biết cùng phe hay khác phe. Đã chốt: so theo phe hiện tại
  (người bị nguyền tính phe Sói); đôi tình nhân khác phe tính là phe thứ ba.
- Hội kín: nút "phạt" cho chủ phòng, và gợi ý cho Sói con: chưa quyết (chỉ có trong Ma Sói Cổ
  điển).
