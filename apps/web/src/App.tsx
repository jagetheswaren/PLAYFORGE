import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ToastProvider } from "./components/Toast";
import { AuthProvider } from "./context/AuthContext";
import { AdminPage } from "./pages/AdminPage";
import { AiCreatorPage } from "./pages/AiCreatorPage";
import { AuthPage } from "./pages/AuthPage";
import { DeveloperHubPage } from "./pages/DeveloperHubPage";
import { ExplorePage } from "./pages/ExplorePage";
import { GameDetailPage } from "./pages/GameDetailPage";
import { GamePlayerPage } from "./pages/GamePlayerPage";
import { GitHubRemixPage } from "./pages/GitHubRemixPage";
import { HomePage } from "./pages/HomePage";
import { LeaderboardsPage } from "./pages/LeaderboardsPage";
import { MultiplayerPage } from "./pages/MultiplayerPage";
import { ProfilePage } from "./pages/ProfilePage";
import { SettingsPage } from "./pages/SettingsPage";
import { StudioPage } from "./pages/StudioPage";

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/games/:slug" element={<GameDetailPage />} />
              <Route path="/play/:slug" element={<GamePlayerPage />} />
              <Route path="/play/session/:sessionId" element={<GamePlayerPage />} />
              <Route path="/multiplayer" element={<MultiplayerPage />} />
              <Route path="/multiplayer/:code" element={<MultiplayerPage />} />
              <Route path="/studio" element={<StudioPage />} />
              <Route path="/remix" element={<GitHubRemixPage />} />
              <Route path="/ai-creator" element={<AiCreatorPage />} />
              <Route path="/leaderboards" element={<LeaderboardsPage />} />
              <Route path="/developer" element={<DeveloperHubPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/admin" element={<AdminPage />} />
            </Routes>
          </Layout>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
