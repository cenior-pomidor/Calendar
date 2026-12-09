import { database } from "./store";
import { Row } from "./model";
export const builtins: Row[] = [
  { id: "STANDARD", title: "Стандартный", family: "Inter" },
  {
    id: "BOSSKIDS",
    title: "Bosskids SHA",
    family: "Bosskids",
    file: "calendar_bosskids.otf",
  },
  {
    id: "INNER_CITY",
    title: "Inner City",
    family: "InnerCity",
    file: "calendar_inner_city.ttf",
    englishOnly: true,
  },
  {
    id: "JACATRA",
    title: "THE JACATRA",
    family: "Jacatra",
    file: "calendar_jacatra.otf",
    englishOnly: true,
  },
  {
    id: "XYZ_KONPYUTA",
    title: "XYZKonpyuta ALT",
    family: "XYZKonpyuta",
    file: "calendar_xyz_konpyuta.ttf",
  },
  {
    id: "RUSSIAN_PUNK",
    title: "RussianPunk",
    family: "RussianPunk",
    file: "calendar_russian_punk.ttf",
  },
];
export async function loadFonts() {
  const fonts = await (await database).getAll("fonts");
  for (const f of fonts) await loadFont(f);
  return fonts;
}
async function loadFont(f: Row) {
  try {
    const font = new FontFace("UserFont" + f.id, f.bytes);
    await font.load();
    document.fonts.add(font);
  } catch {}
}
// Inspect cmap rather than guessing coverage from the name of the uploaded file.
export function hasCyrillic(bytes: ArrayBuffer) {
  const v = new DataView(bytes);
  const tag = (i: number) =>
    String.fromCharCode(
      v.getUint8(i),
      v.getUint8(i + 1),
      v.getUint8(i + 2),
      v.getUint8(i + 3),
    );
  const num = v.getUint16(4);
  let cmap = 0;
  for (let i = 0; i < num; i++) {
    const pos = 12 + i * 16;
    if (tag(pos) === "cmap") cmap = v.getUint32(pos + 8);
  }
  if (!cmap) return false;
  const count = v.getUint16(cmap + 2);
  const covered = (cp: number) => {
    for (let i = 0; i < count; i++) {
      const pos = cmap + 4 + i * 8,
        platform = v.getUint16(pos);
      if (platform !== 0 && platform !== 3) continue;
      const sub = cmap + v.getUint32(pos + 4),
        format = v.getUint16(sub);
      if (format === 4) {
        const n = v.getUint16(sub + 6) / 2,
          end = sub + 14,
          start = end + 2 * n + 2;
        for (let j = 0; j < n; j++) {
          if (cp < v.getUint16(start + 2 * j) || cp > v.getUint16(end + 2 * j))
            continue;
          const delta = start + 2 * n,
            offset = delta + 2 * n,
            r = v.getUint16(offset + 2 * j);
          return r
            ? ((v.getUint16(
                offset + 2 * j + r + 2 * (cp - v.getUint16(start + 2 * j)),
              ) +
                v.getInt16(delta + 2 * j)) &
                65535) !==
                0
            : ((cp + v.getInt16(delta + 2 * j)) & 65535) !== 0;
        }
      } else if (format === 12) {
        const groups = v.getUint32(sub + 12);
        for (let j = 0; j < groups; j++) {
          const p = sub + 16 + j * 12;
          if (cp >= v.getUint32(p) && cp <= v.getUint32(p + 4))
            return v.getUint32(p + 8) + cp - v.getUint32(p) !== 0;
        }
      }
    }
    return false;
  };
  return [
    ..."АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя",
  ].every((c) => covered(c.codePointAt(0)!));
}
export async function importFont(file: File) {
  if (file.size > 5 * 1024 * 1024)
    throw Error("Максимальный размер шрифта — 5 МБ");
  if (!/\.(ttf|otf)$/i.test(file.name))
    throw Error("Выберите файл .ttf или .otf");
  const bytes = await file.arrayBuffer(),
    font = {
      id: crypto.randomUUID().replace(/-/g, ""),
      title: file.name.replace(/\.(ttf|otf)$/i, ""),
      bytes,
      englishOnly: !hasCyrillic(bytes),
    };
  const check = new FontFace("check", bytes);
  await check.load();
  await (await database).put("fonts", font);
  await loadFont(font);
  return font;
}
