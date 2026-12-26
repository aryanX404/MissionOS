import Logo from "../../../../components/ui/Logo";
import styles from "./Footer.module.css";
import page from "../../Landing.module.css";
import { SOCIAL_LINKS } from "../../../../constants/links";

const Footer = () => (
  <footer className={styles.footer}>
    <div className={`${page.container} ${styles.row}`}>
      <span className={styles.brand}>
        <Logo size={24} />
        MissionOS
      </span>
      <span className={styles.credit}>Built by Aryan Kumar Singh</span>
      <nav className={styles.links} aria-label="Links">
        {SOCIAL_LINKS.filter((l) => l.href).map((link) => (
          <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
            {link.label}
          </a>
        ))}
      </nav>
    </div>
  </footer>
);

export default Footer;
