import useTheme from "../../../../hooks/useTheme";
import styles from "./Screen.module.css";

// A real screenshot of the app in a phone frame, in the visitor's theme.
// Files: public/screens/<name>-<light|dark>.webp, taken with sample data.
const Screen = ({ name, alt, eager = false, className = "" }) => {
  const { theme } = useTheme();
  return (
    <span className={`${styles.phone} ${className}`}>
      <img src={`/screens/${name}-${theme}.webp`} alt={alt} width="640" height="1385" loading={eager ? "eager" : "lazy"} draggable="false" />
    </span>
  );
};

export default Screen;
