import { createRoot } from "react-dom/client";
import App from "./ui/App";
import { startAccess } from "./access";
import { T, restoreLanguage } from "./i18n";
import { clearOldStorage } from "./ui/storage";
import "./ui/themes.css";
import "./styles.css";
import "./ui/experience.css";
import "./ui/visual.css";
import "./ui/strips.css";
import "./ui/menu.css";
import "./ui/accessibility.css";

clearOldStorage(localStorage);
restoreLanguage();
startAccess();
const root = document.getElementById("root");
if (!root) throw new Error(T.error.root);
createRoot(root).render(<App />);
