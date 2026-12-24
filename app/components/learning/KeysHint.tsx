import styles from "./learning.module.css";

/** Only where a mouse says that there is likely a keyboard too. */
export function KeysHint({ children }: { children: string }) {
  return <p className={`muted small ${styles.keysHint}`}>{children}</p>;
}
