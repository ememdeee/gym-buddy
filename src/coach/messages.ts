/**
 * Buddy's personality lines, in casual Indonesian.
 *
 * Rules for every line here:
 * - It is only a reaction. No training advice (weight, reps, form, rest length):
 *   that text belongs to the coach (progression.ts, engine.ts, recommendDay.ts).
 * - It must be true for the situation it is listed under.
 * - Never joke about pain.
 * - Short: at most MAX_LINE characters after filling in, so bubbles keep their size.
 *
 * A line with a {placeholder} is only used when that value is known.
 */
export const MAX_LINE = 58;

export const LINES = {
  // ---------- Home ----------
  helloMorning: ["Pagi!", "Pagi, semangat!", "Pagi! Aku udah melek.", "Pagi pagi udah ketemu kamu!", "Pagi! Aku baru cuci muka.", "Selamat pagi, jagoan!", "Pagi! Rambutmu lucu.", "Pagi! Aku siap duluan."],
  helloNoon: ["Siang!", "Siang, jagoan!", "Siang! Panas ya?", "Hai, siang!", "Siang! Udah makan?", "Siang! Aku nungguin lho.", "Siang bolong ketemu kamu!", "Siang! Aku lagi on fire."],
  helloAfternoon: ["Sore!", "Sore, jagoan!", "Hai, sore!", "Sore! Akhirnya datang.", "Sore! Harimu gimana?", "Sore! Aku udah siap nih.", "Sore sore ketemu kamu!", "Sore! Kangen dikit."],
  helloNight: ["Malam!", "Malam, jagoan!", "Hai, malam!", "Malam! Belum ngantuk kan?", "Malam! Masih kuat ya kamu.", "Malam! Aku masih melek.", "Malam malam ketemu kamu!", "Malam! Gym sepi, asik."],
  comeback: ["Kamu balik!", "Kangeeen!", "Akhirnya ketemu lagi!", "Hoaam... eh, kamu datang!", "Kamu! Aku nungguin lho.", "Yeay, kamu balik!", "Aku sampai ketiduran.", "Halo lagi! Senang banget."],
  pickDay: ["Oke, {day}. Gas!", "{day}? Aku ikut!", "Sip, {day} ya.", "{day}! Ikat kepala siap.", "Oke bos, {day}!", "{day}? Asik, berangkat!", "Siap, kita {day}.", "{day} pilihanmu, aku temani."],

  // ---------- Playing with Buddy ----------
  tap: ["Hihi, geli!", "Eh! Kaget aku.", "Boing!", "Kenyal kan?", "Aku mochi, bukan tombol!", "Hehe, lagi dong.", "Iya, aku di sini!", "Toel balik nih!", "Pipiku jangan dicubit!", "Hai juga!", "Aduh, empuk ya?", "Itu perutku, hihi.", "Tos dulu!", "Ada yang manggil?", "Ikat kepalaku keren kan?", "Aku lagi latihan jadi kenyal.", "Pencet aku, aku senang.", "Mochi rasa semangat!", "Hihihi, stop, eh jangan stop.", "Kamu lucu deh.", "Boing boing!", "Aku nggak gigit kok.", "Satu toel, satu senyum.", "Psst, kamu keren."],
  flip: ["Hap! Salto!", "Lihat nggak? Salto!", "Wuuus! Mendarat mulus.", "Ta-daa!", "Nilai saltoku berapa?", "Aku belajar ini semalaman.", "Muter duluuu!", "Salto mochi spesial!", "Yes, nggak jatuh!", "Mochi terbang!"],
  dizzy: ["Pusiiing...", "Dunia kok muter?", "Ada tiga kamu di sini...", "Woaaa, bintang bintang...", "Tunggu, aku oleng.", "Mochi blender, tolong!", "Lantainya goyang ya?", "Udah udah, ampun!", "Aku lihat mochi terbang...", "Bentar, cari keseimbangan."],
  pet: ["Nyamaaan...", "Hmm, enak dielus.", "Aku meleleh nih...", "Gepeng tapi bahagia.", "Jangan berhenti dulu...", "Sayang kamu juga!", "Purrr. Eh, aku bukan kucing.", "Peluk balik!", "Hangat ya.", "Mochi gepeng, hati penuh."],
  drag: ["Molooor!", "Aku karet apa mochi?", "Boing! Balik lagi.", "Melar dikit nggak apa.", "Ditarik ke mana nih?", "Wiii, seluncuran!", "Eits, lepas! Hihi.", "Elastis kan aku?", "Kayak keju mozzarella!", "Tarik, lepas, boing!"],

  // ---------- Preview, history, settings ----------
  preview: ["Aku udah pakai ikat kepala!", "Ini rencana kita hari ini.", "Aku siap kapan pun kamu siap.", "Dompet, botol, semangat. Lengkap!", "Kita kerjain bareng ya.", "Aku pegang catatannya.", "Tinggal pencet Mulai!", "Aku deg-degan, seneng.", "Siap jadi tim hebat?", "Aku duduk di barisan depan."],
  previewShort: ["Mode kilat, oke!", "Mepet pun jadi.", "Singkat, tetap seru.", "Sebentar tapi datang, keren.", "Wuss, versi ringkas!", "Oke, yang utama aja."],
  previewFull: ["Oke, versi lengkap!", "Balik ke menu lengkap.", "Santai, waktunya banyak.", "Lengkap! Aku suka.", "Sip, semuanya masuk.", "Paket komplit!"],
  history: ["Semua jejakmu ada di sini.", "Lihat, udah sejauh ini!", "Aku catat semuanya lho.", "{n} sesi! Aku ikut bangga.", "{n} sesi, semuanya kamu.", "Ini album kenangan kita.", "Buku harian otot, hihi.", "Tiap kotak ada ceritanya."],
  historyEmpty: ["Halaman pertama masih kosong.", "Bukunya baru, wangi.", "Aku udah siapin pensil.", "Nanti kita isi bareng.", "Cerita kita mulai dari sini.", "Kosong, tapi nggak lama lagi."],
  settings: ["Atur sesukamu, aku ikut.", "Ini ruang mesinku.", "Hati-hati, geli di sini.", "Obengnya mana ya?", "Aku bantu pegang senter.", "Rapi rapi dulu.", "Tombolnya banyak ya.", "Mau atur apa hari ini?"],
  backupDone: ["Aman! Datamu udah disalin.", "Yes, catatan kita aman.", "Backup beres, aku lega.", "Disimpan baik-baik ya."],

  // ---------- General warm-up ----------
  warmup: ["Aku ikut lari di tempat!", "Mesin mochi mulai panas.", "Tuk tuk tuk, aku ikut!", "Aku udah mulai hangat nih.", "Playlist udah nyala belum?", "Badan bangun, aku juga.", "Mochi hangat lebih kenyal.", "Aku nemenin di sebelah.", "Ikat kepala, cek. Senyum, cek.", "Dikit lagi kita main."],
  warmupOver: ["Udah hangat! Lanjut yuk.", "Mochi matang, siap!", "Beres! Aku udah panas.", "Oke, mesin nyala!", "Hangat! Ayo ke alatnya.", "Siap tempur!"],
  warmupSet: ["Set pembuka, santai aja.", "Tes tes, satu dua.", "Kenalan dulu sama {ex}.", "Halo {ex}!", "Aku ikut pemanasan.", "Ini baru pembukaan.", "Masih ringan, aku senyum.", "Cek sound dulu, hihi."],
  warmupSetDone: ["Badan mulai panas!", "Pembukaan beres.", "Aku udah hangat, kamu?", "Oke, mesin nyala.", "{ex} udah kenal kita.", "Sip, satu pemanasan lewat."],

  // ---------- Before a set ----------
  setFirst: ["{ex}, kita datang!", "Set pertama, aku siap!", "Mulai {ex} nih, asik!", "Aku pegang catatan, kamu angkat.", "Halo {ex}, ketemu lagi!", "Pembuka {ex}. Aku nonton!", "Aku di pojok, teriak semangat.", "{ex} time!", "Set satu, senyum dulu.", "Ikat kepala kencang, siap!"],
  setMiddle: ["Set {set}, aku siap!", "Lanjut set {set}!", "Set {set} udah nunggu.", "Ketemu lagi di set {set}.", "Aku masih semangat, kamu?", "Kita di tengah jalan nih.", "Set {set}, tim mochi siap!", "Yuk, set {set} bareng aku.", "Aku udah lap keringat.", "{ex} babak {set}!"],
  setLast: ["Set terakhir {ex}!", "Terakhir nih, aku nonton!", "Satu set lagi, {ex} beres.", "Penutup {ex}. Aku siap!", "Ini yang terakhir, yuk!", "Final {ex}! Drum roll...", "Tinggal ini, lalu {ex} kelar.", "Set pamungkas! Aku teriak ya."],
  restOver: ["Teng! Set {set} nih!", "Aku udah loncat duluan!", "Waktunya, set {set}!", "Bangun bangun, yuk!", "Istirahat habis! Aku siap.", "Hop! Balik ke {ex}!", "Ding ding! Ronde {set}!", "Ayo, aku udah berdiri!", "Set {set} manggil kamu!", "Yuk yuk yuk!"],

  // ---------- During a set ----------
  setRunning: ["Ayo ayo ayo!", "Kamu bisa, aku yakin!", "Gas, aku di sini!", "Aku teriak dari sini: AYO!", "Hup hup hup!", "Keren banget dilihat dari sini.", "Gaya {ex} yang keren!", "Fokus, aku jagain waktunya.", "Set {set}, tunjukkan!", "Kamu kuat!", "Semangat semangat!", "Aku ikut ngeden, hihi.", "Lihat siapa yang kuat!", "Tim mochi, gas!", "Wuih, mantap!", "Aku goyang, kamu angkat.", "Yes yes yes!", "Penonton berdiri semua!"],
  setRunningLast: ["Set terakhir, ayo!", "Terakhir {ex}, gas!", "Ini penutupnya, kamu bisa!", "Final! Aku teriak paling kencang.", "Set pamungkas, semangat!", "Habis ini {ex} beres. Ayo!", "Penutup yang keren, yuk!", "Babak final {ex}!"],
  setMid: ["Masih jalan, keren!", "Aku masih teriak nih!", "Kamu tahan banting ya.", "Aku nggak kedip lho.", "Mantap, aku masih di sini.", "Aku ikut keringetan.", "Pantang nyerah nih kamu.", "Wow, masih lanjut!"],
  setLong: ["Lama juga nih, hebat!", "Aku udah ganti gaya dua kali.", "Semangatmu panjang ya!", "Aku setia nungguin.", "Wih, awet banget!", "Aku masih goyang di sini.", "Marathon {ex} nih?", "Kakiku pegal nonton, hihi."],
  setVeryLong: ["Udah kelar? Pencet Selesai ya.", "Halo? Tombol Selesai kangen.", "Lupa pencet Selesai, ya?", "Kalau udah, ketuk Selesai ya.", "Aku masih nunggu di sini.", "Timernya masih jalan lho."],

  // ---------- After a set, by what really happened ----------
  setStrong: ["{reps} rep! Kuat banget!", "Gila, {reps} rep!", "Set {set} kamu lahap habis!", "{reps} rep, aku tepuk tangan!", "{kg} kayak kapas ya!", "Wih, {kg} dapat {reps} rep!", "Tenagamu dari mana sih?", "Aku bangga banget barusan!", "Itu tadi keren parah!", "{ex} takut sama kamu.", "Bintang buat set {set}!", "Kuat! Aku sampai loncat.", "{reps} rep, mulus!", "Mochi ini terpukau.", "Cakep! Set {set} juara."],
  setGood: ["{reps} rep, sip!", "Set {set} masuk catatan!", "Nah, gitu dong!", "Rapi! Aku suka.", "{reps} rep, aku catat ya.", "Mantap, set {set} beres.", "Tos dulu! Pak!", "Oke banget tadi.", "Satu set lagi di kantong.", "Yes, {ex} jalan terus.", "Konsisten nih, keren.", "Kerja bagus, partner!", "{kg}, {reps} rep. Sip!", "Aku senyum lihatnya.", "Set {set}, centang!"],
  setAllOut: ["Fiuh, total banget tadi!", "Kamu kasih semuanya, salut.", "Tenaganya keluar semua ya.", "Wah, aku ikut ngos-ngosan.", "Perjuangan set {set}, salut!", "Habis-habisan! Aku lihat kok.", "Duduk sini, bareng aku.", "Fiuh... {reps} rep penuh juang."],
  setTough: ["Berat ya? Kamu tetap maju.", "Nggak apa, aku tetap bangga.", "Set berat itu juga latihan.", "Kamu berani nyoba, itu keren.", "Satu set nggak nentuin harimu.", "Tetap aku catat, tetap berarti.", "Sini, istirahat bareng aku.", "Hari berat pun kamu datang.", "Aku di timmu, apa pun hasilnya.", "Tadi susah, dan kamu hadapi.", "Peluk mochi dulu.", "Nggak apa, kita bareng."],
  setLogged: ["Set {set} masuk catatan.", "Oke, udah aku catat.", "Kecatat! Aku duduk dulu.", "Sip, set {set} tersimpan.", "Catatan aman di aku.", "Beres, udah aku tulis."],
  record: ["REKOR BARU! {ex}!", "Rekor! {kg} x {reps}!", "Kamu ngalahin dirimu sendiri!", "Rekor {ex} pecah!", "Tahan... REKOR BARU!", "Sejarah baru: {kg} x {reps}!", "Piala buat kamu! Rekor!", "Belum pernah sekuat ini!", "Rekor! Aku loncat loncat!", "Wooo! Rekor {ex}!"],
  exerciseDone: ["{ex} beres, {sets} set!", "Dadah {ex}, makasih!", "{ex} kelar! Tos!", "Satu latihan lagi beres.", "Coret {ex} dari daftar!", "{ex} tamat. Lanjut cerita baru.", "Yes, {ex} selesai!", "Beres! Aku lipat catatannya."],

  // ---------- Rest ----------
  rest: ["Aku minum dulu, kamu juga ya.", "Glek glek glek... ahh.", "Botolku botol kuning, keren.", "Selonjoran bentar.", "Aku duduk, kamu duduk.", "Waktunya ngadem.", "Minum yuk, tos botol!", "Aku jagain waktunya.", "Santai, aku yang hitung.", "Lap keringat dulu.", "Hmm, air putih memang enak.", "Aku rebahan dikit ya.", "Ganti lagu dulu, boleh.", "Jeda iklan sebentar.", "Mochi juga butuh minum.", "Aku ngelamun dulu ya..."],
  restLong: ["Masih istirahat, masih minum.", "Botolku tinggal setengah.", "Aku hampir ketiduran, hihi.", "Lagi mikirin mochi stroberi.", "Tik tok, aku masih ngitung.", "Aku hitung ubin dulu.", "Nyaman ya duduknya.", "Aku jaga alatnya, tenang.", "Udah minum belum?", "Haha, lagu ini enak."],
  restNext: ["Habis ini {next}!", "Ketemu {next} sebentar lagi.", "Dari {ex} pindah ke {next}.", "{next} udah nunggu kita.", "Cari alat {next} yuk.", "Aku minum, lalu {next}.", "Sambil minum, lirik {next}.", "Babak baru: {next}!"],
  restEnding: ["Bentar lagi nih...", "Siap-siap ya!", "Aku udah berdiri!", "Tutup botol, siap!", "Hitung mundur, yuk!", "Ikat kepala, kencang!", "Ayo ayo, dikit lagi.", "Aku pemanasan loncat dulu."],
  restMore: ["Oke, tambah santai.", "Asik, minum lagi.", "Sip, aku duduk lagi.", "Boleh, nggak buru-buru.", "Nambah 15 detik, siap.", "Hehe, aku juga mau."],
  restLess: ["Wus, dipercepat!", "Oke, aku siap-siap.", "Potong 15 detik, sip.", "Siap, lebih cepat.", "Oke, botol kututup.", "Baik, waktunya kupangkas."],
  restSkip: ["Langsung? Oke, aku ikut!", "Udah siap? Aku juga!", "Oke, kita jalan!", "Sip, balik ke alat.", "Aku kejar dari belakang!", "Botolku belum ditutup, hihi."],

  // ---------- Changing the plan ----------
  weightUp: ["Jadi {kg}. Aku pegangan!", "{kg}! Aku melotot.", "Oke, {kg} aku catat.", "{kg}? Wih, siap!", "Naik ke {kg}, sip.", "Cling! {kg} terpasang.", "{kg}, aku siap teriak.", "Oke bos, {kg}!"],
  weightDown: ["Jadi {kg}. Sip!", "{kg}, aku catat.", "Oke, {kg} ya.", "{kg}, semangatnya tetap.", "Siap, kita pakai {kg}.", "{kg} juga keren.", "Oke bos, {kg}!", "Cling! Jadi {kg}."],
  weightSet: ["Oke, aku catat ya.", "Sip, udah diatur.", "Siap, angka baru!", "Oke bos!", "Beres, aku ingat.", "Catat, catat, catat."],
  swap: ["Halo {ex}, salam kenal!", "Ganti {ex}? Boleh!", "{ex} masuk lapangan!", "Oke, kita main {ex}.", "Pergantian pemain: {ex}!", "Sip, {ex} jadi temanmu.", "{ex}, giliranmu!", "Tukar! Sekarang {ex}."],
  skip: ["Oke, kita lanjut {ex}.", "Nggak apa, sekarang {ex}.", "Sip, pindah ke {ex}.", "Lewat dulu. Halo {ex}!", "Oke, {ex} udah nunggu.", "Santai, kita ke {ex}."],

  // ---------- Pain: calm and kind, never a joke ----------
  painAfter: ["Makasih udah bilang ke aku.", "Kesehatanmu nomor satu.", "Berhenti tadi keputusan bagus.", "Aku temani, nggak buru-buru.", "Dengar badanmu ya.", "Kamu lebih penting dari angka.", "Nggak apa, aku di sini.", "Kabari aku kalau sakit lagi."],

  // ---------- Summary ----------
  done: ["Kita berhasil! Joget dulu!", "Kamu hebat hari ini!", "{day} tamat! Yeay!", "{n} set! Aku tepuk tangan.", "Tim mochi menang!", "Pulang bawa bangga.", "Aku senang banget hari ini!", "Tos besar! Pak!", "Kerja bagus, partner!", "Mandi, makan, senyum.", "{day} beres, kamu keren.", "Konfeti buat kamu!"],
  doneRecord: ["Ada rekor hari ini! Wooo!", "Rekor baru! Aku nangis bahagia.", "Hari bersejarah, partner!", "Kamu pecahkan rekor!", "Pialanya aku lap dulu ya.", "{n} rekor sehari? Gila keren!", "Rekor! Joget konfeti!", "Kamu versi terkuat hari ini!"],
  doneCare: ["Makasih udah jaga badanmu.", "Kamu selesai, dan kamu bijak.", "Istirahat yang nyaman ya.", "Aku bangga sama kamu.", "Semoga cepat enakan ya.", "Udah cukup, kamu hebat."],
  ended: ["Datang aja udah keren.", "Dikit tetap berarti.", "Makasih udah mampir!", "Aku tetap bangga kok.", "Sampai ketemu lagi ya!", "Nggak apa, besok ada lagi.", "Senang ditemani kamu.", "Tetap aku catat semuanya."],
  endedCare: ["Istirahat yang nyaman ya.", "Makasih udah jaga badanmu.", "Semoga cepat enakan ya.", "Aku di sini kapan pun."],
} as const satisfies Record<string, readonly string[]>;

export type Situation = keyof typeof LINES;
export type LineContext = Partial<Record<"ex" | "next" | "day" | "kg" | "set" | "sets" | "reps" | "n", string | number | undefined>>;

/** Names as people say them, so they fit in a bubble. */
const SHORT_NAME: Record<string, string> = {
  "barbell-bench-press": "Bench Press",
  "incline-dumbbell-press": "Incline Press",
  "seated-dumbbell-shoulder-press": "Shoulder Press",
  "dumbbell-lateral-raise": "Lateral Raise",
  "triceps-rope-pushdown": "Pushdown",
  "overhead-cable-triceps-extension": "Triceps Extension",
  "chest-supported-row": "Row",
  "wide-grip-seated-cable-row": "Cable Row",
  "ez-bar-curl": "Curl",
  "barbell-back-squat": "Squat",
  "lying-leg-curl": "Leg Curl",
  "standing-calf-raise": "Calf Raise",
  "dumbbell-bench-press": "Bench Press",
  "incline-machine-press": "Incline Press",
  "machine-shoulder-press": "Shoulder Press",
  "cable-lateral-raise": "Lateral Raise",
  "straight-bar-pushdown": "Pushdown",
  "dumbbell-overhead-extension": "Triceps Extension",
  "one-arm-dumbbell-row": "Row",
  "assisted-pull-up": "Pull-up",
};

export function shortName(ex: { id: string; name: string }): string {
  const known = SHORT_NAME[ex.id];
  if (known) return known;
  const words = ex.name.replace(/\s*\(.*\)/, "").split(" ");
  return words.length > 2 ? words.slice(-2).join(" ") : words.join(" ");
}

const holes = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as keyof LineContext);

export function fill(template: string, ctx: LineContext): string {
  return template.replace(/\{(\w+)\}/g, (_, k: keyof LineContext) => String(ctx[k] ?? ""));
}

/** Short id of a line, so edits to the bank do not mix up what was already said. */
export function lineId(t: string): string {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export interface LineStore {
  load(): string | null;
  save(v: string): void;
}

/**
 * Picks lines like cards from a deck: a line comes back only after every other
 * usable line of that situation was said. What was said is kept in the store.
 */
export function createPicker(store: LineStore, random: () => number = Math.random) {
  let said: Record<string, string[]> | null = null;
  const read = (): Record<string, string[]> => {
    if (said) return said;
    said = {};
    try {
      const raw: unknown = JSON.parse(store.load() ?? "{}");
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        for (const [k, v] of Object.entries(raw)) if (Array.isArray(v)) said[k] = v.filter((x): x is string => typeof x === "string");
      }
    } catch {
      /* broken or blocked storage: start fresh */
    }
    return said;
  };

  return function pick(situation: Situation, ctx: LineContext = {}): string {
    const pool = (LINES[situation] as readonly string[]).filter((t) => holes(t).every((h) => ctx[h] != null && ctx[h] !== ""));
    if (!pool.length) return "";
    const all = read();
    let used = all[situation] ?? [];
    let fresh = pool.filter((t) => !used.includes(lineId(t)));
    if (!fresh.length) {
      const ids = new Set(pool.map(lineId));
      const last = [...used].reverse().find((x) => ids.has(x));
      used = used.filter((x) => !ids.has(x));
      fresh = pool.length > 1 ? pool.filter((t) => lineId(t) !== last) : pool;
    }
    const line = fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
    all[situation] = [...used, lineId(line)].slice(-LINES[situation].length);
    try {
      store.save(JSON.stringify(all));
    } catch {
      /* private mode or full: only this visit is remembered */
    }
    return fill(line, ctx);
  };
}

const KEY = "gym-buddy:lines";
export const pickLine = createPicker({
  load: () => (typeof localStorage === "undefined" ? null : localStorage.getItem(KEY)),
  save: (v) => {
    if (typeof localStorage !== "undefined") localStorage.setItem(KEY, v);
  },
});

const cache = new Map<string, string>();

/**
 * The line for one moment. The same key always gives the same text, so screens
 * that re-render all the time (the timer) can call this on every render.
 */
export function lineFor(key: string, situation: Situation, ctx: LineContext = {}): string {
  const k = `${situation}|${key}`;
  const hit = cache.get(k);
  if (hit != null) return hit;
  const line = pickLine(situation, ctx);
  cache.set(k, line);
  if (cache.size > 80) cache.delete(cache.keys().next().value!);
  return line;
}
