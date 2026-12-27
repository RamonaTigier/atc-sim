import { createRoot } from "react-dom/client";
import App from "./ui/App";
import { T, restoreLanguage } from "./i18n";
import "./styles.css";
import "./ui/experience.css";
import "./ui/visual.css";

restoreLanguage();
const root = document.getElementById("root");
if (!root) throw new Error(T.error.root);
createRoot(root).render(<App />);
