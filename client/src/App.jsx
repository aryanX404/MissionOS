import AppRoutes from "./routes/AppRoutes";
import { Toaster } from "./components/ui/Toast";

function App() {
  return (
    <>
      <AppRoutes />
      <Toaster />
    </>
  );
}

export default App;
