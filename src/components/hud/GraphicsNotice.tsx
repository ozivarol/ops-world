import { useState } from "react";
import type { GraphicsMode } from "@/lib/graphics";
import styles from "./GraphicsNotice.module.css";

/** Explains a slow or missing world when the browser is not using the graphics card. */
export function GraphicsNotice({ mode }: { mode: GraphicsMode }) {
  const [dismissed, setDismissed] = useState(false);
  if (mode === "gpu" || dismissed) return null;
  return (
    <div className={styles.notice} role="alert">
      <div>
        <b>{mode === "software" ? "Tarayıcın ekran kartını kullanmıyor" : "WebGL açılamadı"}</b>
        <p>
          Tarayıcı ayarlarında Sistem bölümünden grafik (donanım) hızlandırmayı aç ve tarayıcıyı yeniden başlat.
          {mode === "software" && " O zamana kadar düşük kalitede çalışır."}
        </p>
      </div>
      <button type="button" onClick={() => setDismissed(true)} aria-label="Uyarıyı kapat">
        ✕
      </button>
    </div>
  );
}
