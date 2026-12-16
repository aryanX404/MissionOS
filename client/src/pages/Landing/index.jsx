import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Workflow from "./components/Workflow";
import Features from "./components/Features";
import Footer from "./components/Footer";
import styles from "./Landing.module.css";

// The public home page. Logged-in visitors go straight to Today
// (components/auth/PublicOnlyRoute).
const Landing = () => (
  <div className={styles.page}>
    <Navbar />
    <main>
      <Hero />
      <Workflow />
      <Features />
    </main>
    <Footer />
  </div>
);

export default Landing;
