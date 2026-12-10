"use client";
import { useState, type ReactNode } from "react";
import styles from "./v4-preview-workspace.module.css";

export function V4ViewportControls({width, onChange}: {width: number; onChange: (width: number) => void}) {
  return <div className={styles.controls} role="group" aria-label="手機預覽尺寸">
    {[360, 390, 430, 520].map(size => <button key={size} type="button" aria-pressed={width === size} onClick={() => onChange(size)}>{size}</button>)}
  </div>;
}
export default function V4PreviewWorkspace({children}: {children: ReactNode}) {
  const [width, setWidth] = useState(390);
  return <div className={styles.workspace}>
    <div className={styles.toolbar}><span>即時草稿預覽 · {width}px</span><V4ViewportControls width={width} onChange={setWidth} /></div>
    <div className={styles.stage}>
      <div className={styles.viewport} style={{width}}>{children}</div>
    </div>
  </div>;
}
