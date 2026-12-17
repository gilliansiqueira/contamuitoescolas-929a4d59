import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { installPreloadRecovery } from "@/lib/lazyWithReload";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/figtree/400.css";
import "@fontsource/figtree/500.css";
import "@fontsource/figtree/600.css";
import "./index.css";

const uninstallPreloadRecovery = installPreloadRecovery();
if (import.meta.hot) import.meta.hot.dispose(uninstallPreloadRecovery);

createRoot(document.getElementById("root")!).render(<AppErrorBoundary listenToPreload><App /></AppErrorBoundary>);
