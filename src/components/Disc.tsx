import styles from "./Disc.module.css";

export type DiscColor = "red" | "blue" | "empty";

type DiscProps = {
  color: DiscColor;
};

export default function Disc({ color }: DiscProps) {
  return <span className={`${styles.disc} ${styles[color]}`} aria-hidden="true" />;
}
