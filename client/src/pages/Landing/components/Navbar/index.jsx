import { Link, useNavigate } from "react-router-dom";
import styles from "./Navbar.module.css";
import CyberButton from "../../../../components/ui/CyberButton";

const Navbar = () => {
  const navigate = useNavigate();

  return (
    <header className={styles.navbar}>
      <Link to="/" className={styles.logo}>
        MissionOS
      </Link>

      <nav className={styles.links} aria-label="Main">
        <a href="#workflow">How it works</a>
        <a href="#modules">Modules</a>
      </nav>

      <CyberButton variant="secondary" onClick={() => navigate("/login")}>
        Log in
      </CyberButton>
    </header>
  );
};

export default Navbar;
