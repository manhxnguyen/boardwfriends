# Prompt tạo hình các vai còn thiếu

Các hình đã có (giữ nguyên phong cách này): mặt sau, Dân làng, Sói, Tiên tri, Bảo vệ, Thợ săn,
Phù thuỷ, 4 hình nền. Phong cách: **A. Bóng đêm tối giản** ([art-spec.md](art-spec.md) mục 4).

Còn thiếu **16 vai**. Vai nào chưa có hình thì app vẫn dùng emoji, nên làm dần cũng được.

## Cách dùng

1. Dán **Prompt chung** rồi thêm dòng `Subject:` của từng vai ngay phía sau.
2. Nên gửi kèm 1–2 hình đã có (ví dụ `role-werewolf.webp`, `role-witch.webp`) làm ảnh tham chiếu
   để giữ cùng phong cách.
3. Đặt tên file đúng như cột **File**, bỏ vào `apps/web/src/assets/art/`. PNG hoặc WebP, dọc 5:7
   (1500×2100 hoặc 750×1050 đều được).

## Prompt chung

```text
Flat vector illustration, minimalist silhouette style with clean cut-paper shapes, deep navy night
sky (#0F1B2D), a large pale-yellow full moon (#F4D35E) behind the character's head, dark pine trees
and small village houses with warm lit windows silhouetted on both sides, soft cream rim light on
the character's edges, limited palette of navy, moon yellow, cream and one accent color
{ACCENT}, waist-up character in 3/4 view, centered, expressive face, strong readable shapes,
lower third fading into dark navy, no text, no letters, no border, no frame, portrait 5:7.
```

Màu nhấn `{ACCENT}` theo phe:

- Phe Làng: `steel blue #2E86C1`
- Phe Sói: `blood red #C0392B`
- Phe phụ của Sói: `rose red #C0566B`
- Độc lập: `purple #8E44AD`

## Ma Sói Việt (4 vai mới)

| File                   | Vai           | Màu nhấn                           | Subject                                                                                                                                                                                    |
| ---------------------- | ------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `role-cupid.png`       | Thần tình yêu | Phe Làng, thêm hồng `#E05A8A` nhạt | `Subject: a young cupid with small feathered wings, drawing a bow with a heart-tipped arrow, a faint glowing thread of light curling from the arrow, gentle mischievous smile.`            |
| `role-elder.png`       | Già làng      | Phe Làng                           | `Subject: a wise old village elder with a long white beard and a carved wooden walking staff, an old healed scar of claw marks on his forearm, calm and unafraid eyes.`                    |
| `role-cursed-wolf.png` | Sói nguyền    | Phe Sói, thêm tím đen `#5B2C6F`    | `Subject: a werewolf in a tattered dark hooded robe, one clawed hand raised releasing curling dark-purple smoke shaped like a crescent moon, glowing violet eyes, menacing and sly.`       |
| `role-half-wolf.png`   | Bán sói       | Nửa xanh Phe Làng, nửa đỏ Phe Sói  | `Subject: a young villager whose face is split down the middle, the left half human and calm, the right half turning into a snarling wolf with fur and a glowing red eye, hands clenched.` |

## Ma Sói Cổ điển (7 vai mở rộng)

| File                     | Vai         | Màu nhấn        | Subject                                                                                                                                                                            |
| ------------------------ | ----------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `role-wolf-cub.png`      | Sói con     | Phe Sói         | `Subject: a small young werewolf cub with oversized ears and paws, fluffy fur, sitting and howling at the moon, cute but with sharp little fangs and glowing red eyes.`            |
| `role-sorceress.png`     | Phù thuỷ tà | Phe phụ của Sói | `Subject: a dark sorceress in a high-collared cloak, holding a glowing crystal pendant on a chain as if searching for someone, narrowed suspicious eyes, faint red aura.`          |
| `role-tanner.png`        | Kẻ chán đời | Độc lập         | `Subject: a gloomy weary man in a worn leather apron, slumped shoulders, dark circles under his eyes, a tired half-smile, arms crossed, looking bored with life.`                  |
| `role-village-idiot.png` | Thằng ngốc  | Phe Làng        | `Subject: a cheerful goofy villager with a crooked straw hat and a big toothy grin, one hand giving an enthusiastic thumbs down, a chicken peeking from his satchel.`              |
| `role-spellcaster.png`   | Pháp sư câm | Phe Làng        | `Subject: a mysterious mage in a long robe, one finger pressed to closed lips, the other hand casting a small glowing rune circle shaped like a sealed mouth.`                     |
| `role-insomniac.png`     | Kẻ mất ngủ  | Phe Làng        | `Subject: a sleepless villager in a nightcap holding a lit candle, wide-open tired eyes with dark circles, peeking sideways as if watching the neighbours.`                        |
| `role-mason.png`         | Hội kín     | Phe Làng        | `Subject: two hooded villagers shown from the waist up, clasping hands in a secret handshake, faces half hidden in shadow, a small square-and-compass sigil glowing between them.` |

## Ma Sói Một Đêm (5 vai)

| File                    | Vai         | Màu nhấn        | Subject                                                                                                                                                      |
| ----------------------- | ----------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `role-doppelganger.png` | Kẻ sao chép | Độc lập         | `Subject: a faceless hooded figure holding up a hand mirror, the mirror reflecting a different person's face, eerie and ambiguous.`                          |
| `role-minion.png`       | Tay sai     | Phe phụ của Sói | `Subject: a hunched loyal servant holding a lantern low, bowing slightly, with the glowing red eyes of a wolf watching from the darkness behind him.`        |
| `role-robber.png`       | Kẻ trộm     | Phe Làng        | `Subject: a nimble thief with a cloth mask over the lower face and a hood, slipping a face-down playing card into his sleeve, sly glance over the shoulder.` |
| `role-troublemaker.png` | Kẻ phá rối  | Phe Làng        | `Subject: a mischievous young prankster with a wide grin, holding two face-down cards crossed in both hands as if swapping them, one eyebrow raised.`        |
| `role-drunk.png`        | Bợm rượu    | Phe Làng        | `Subject: a tipsy villager with rosy cheeks holding a clay wine jug, swaying, dizzy happy expression, a face-down card slipping from his other hand.`        |

Các vai Một Đêm còn lại (Sói, Tiên tri, Dân làng, Hội kín, Kẻ mất ngủ, Thợ săn, Kẻ chán đời) dùng
chung hình với Ma Sói Cổ điển.

## Thứ tự nên làm

1. **Ma Sói Việt:** Thần tình yêu, Già làng, Sói nguyền, Bán sói. Đây là chế độ mặc định.
2. Ma Sói Cổ điển: Sói con, Pháp sư câm, Kẻ chán đời, rồi các vai còn lại.
3. Ma Sói Một Đêm.
