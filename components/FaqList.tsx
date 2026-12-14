import { FAQ } from "@/lib/info.config";
import { SITE } from "@/lib/site";

// Pertanyaan yang sering muncul di chat toko, dengan jawaban dari lib/info.config.ts.
// Pertanyaan yang belum terjawab diteruskan ke WhatsApp toko (atau Shopee bila nomornya kosong).
export default function FaqList() {
  const href = SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(`Halo ${SITE.name}, saya mau bertanya.`)}` : SITE.shopeeUrl;
  return (
    <section className="page faq" id="faq" aria-labelledby="faq-h">
      <p className="kicker">Pertanyaan umum</p>
      <h2 id="faq-h" className="faq__title">Yang sering ditanyakan pembeli</h2>
      <div className="faq__list">
        {FAQ.map((f) => (
          <details className="acc" key={f.q}>
            <summary>{f.q}</summary>
            <p className="faq__a">{f.a}</p>
            {f.source === "contoh" && <p className="fineprint fineprint--left">Jawaban contoh, belum dikonfirmasi toko.</p>}
          </details>
        ))}
      </div>
      <p className="fineprint fineprint--left">Jawaban berasal dari keterangan produk kami di Shopee.</p>
      <a className="btn btn--dark faq__cta" href={href} target="_blank" rel="noreferrer">
        {SITE.whatsapp ? "Tanya lewat WhatsApp" : "Tanya lewat Shopee"}
        <span aria-hidden="true">→</span>
      </a>
    </section>
  );
}
