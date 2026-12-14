import { useEffect } from 'react';
import { GO_SALARY, STARTING_CASH, formatRupiah } from '@shared/data/boardIndonesia';
import { GAME_RULE_FLAGS } from '@shared/engine/rules';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040b18]/80 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-modal-title"
        className="pm-panel max-w-lg w-full max-h-[88dvh] overflow-y-auto p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="rules-modal-title"
              className="font-display font-extrabold text-[1.4rem] text-[color:var(--cream)] leading-tight"
            >
              Aturan Singkat
            </h2>
            <p className="text-[length:var(--text-sm)] text-[color:var(--muted)]">
              Monopoly Party Edisi Nusantara
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-[rgba(6,17,36,0.75)] border border-[var(--line)] text-[color:var(--cream)] font-bold text-[length:var(--text-sm)] hover:border-[var(--kunyit)] cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>

        <div className="space-y-3 text-[length:var(--text-sm)] text-[color:var(--cream)] leading-relaxed">
          <section className="rounded-2xl bg-[rgba(6,17,36,0.48)] border border-[var(--line)] p-3.5 space-y-1">
            <h3 className="font-display font-bold text-[1.02rem] text-[color:var(--kunyit)]">
              1. Modal & Putaran
            </h3>
            <p className="text-[color:var(--muted)]">
              Setiap pemain memulai dengan modal{' '}
              <b className="text-[color:var(--cream)]">{formatRupiah(STARTING_CASH)}</b>. Setiap
              melewati petak MULAI, pemain mendapat gaji{' '}
              <b className="text-[color:var(--cream)]">+{formatRupiah(GO_SALARY)}</b>.
            </p>
          </section>

          {GAME_RULE_FLAGS.enableInitialHouseBundle && (
            <section className="rounded-2xl bg-[rgba(6,17,36,0.48)] border border-[var(--line)] p-3.5 space-y-1">
              <h3 className="font-display font-bold text-[1.02rem] text-[color:var(--kunyit)]">
                2. Paket Tanah + Bangunan (Pembelian Pertama)
              </h3>
              <p className="text-[color:var(--muted)]">
                Saat mendarat di kota kosong, kamu bisa membeli <b className="text-[color:var(--cream)]">Tanah saja</b> atau langsung memilih paket{' '}
                <b className="text-[color:var(--cream)]">Tanah + 1–2 Rumah Joglo</b> (putaran pertama)
                hingga <b className="text-[color:var(--cream)]">Tanah + 3 Rumah</b> setelah 1 putaran.
                Total harga paket selalu ditampilkan di tombol sebelum dibeli.
              </p>
            </section>
          )}

          {GAME_RULE_FLAGS.enableTakeover && (
            <section className="rounded-2xl bg-[rgba(198,66,46,0.14)] border border-[var(--brick)]/45 p-3.5 space-y-1">
              <h3 className="font-display font-bold text-[1.02rem] text-[#ffb6aa]">
                3. Ambil Alih Properti Lawan
              </h3>
              <p className="text-[color:var(--muted)]">
                Jika mendarat di kota milik lawan yang <b className="text-[color:var(--cream)]">bukan Hotel (Landmark)</b> dan{' '}
                <b className="text-[color:var(--cream)]">tidak digadai</b>, setelah membayar sewa kamu
                dapat memilih <b className="text-[color:var(--cream)]">Ambil Alih</b> seharga{' '}
                <b className="text-[color:var(--cream)]">2× (harga tanah + nilai rumah)</b>. Uang dibayar
                langsung ke pemilik lama, seluruh rumah yang berdiri ikut berpindah ke pemilik baru, dan
                notifikasi tampil di papan serta panel Catatan.
              </p>
            </section>
          )}

          <section className="rounded-2xl bg-[rgba(6,17,36,0.48)] border border-[var(--line)] p-3.5 space-y-1">
            <h3 className="font-display font-bold text-[1.02rem] text-[color:var(--kunyit)]">
              4. Lewati Beli, Tukar, & Gadai
            </h3>
            <ul className="list-disc pl-4 space-y-1 text-[color:var(--muted)]">
              <li>
                Memilih <b className="text-[color:var(--cream)]">Lewati saja</b> saat membeli kota akan{' '}
                {GAME_RULE_FLAGS.enableDeclineAuction
                  ? 'membuka lelang untuk semua pemain.'
                  : 'membiarkan kota tetap kosong tanpa lelang.'}
              </li>
              <li>
                Properti yang memiliki rumah atau hotel harus dijual dulu bangunannya sebelum bisa{' '}
                <b className="text-[color:var(--cream)]">Ditukar</b> atau{' '}
                <b className="text-[color:var(--cream)]">Digadai</b>.
              </li>
              <li>
                Hotel (Landmark) dibangun saat kamu mendarat kembali di kota milikmu yang sudah punya 3
                rumah, dan kota ber-Hotel kebal dari Ambil Alih.
              </li>
            </ul>
          </section>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="pm-cta-gold w-full min-h-[46px] rounded-2xl py-2.5 text-[1.05rem] cursor-pointer"
        >
          Mengerti
        </button>
      </div>
    </div>
  );
}
