import { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import { Route, Routes, Navigate } from "react-router";
import * as sessionActions from "./store/session";
import Navigation from "./components/Navigation";
import LoginModal from "./components/LoginModal";
import Splash from "./components/Splash";
import Home from "./components/Home";
function App() {
  const dispatch = useDispatch();
  const [isLoaded, setIsLoaded] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchState, setSearchState] = useState(false);
  useEffect(() => {
    // Show the app even if the session check fails (logged out).
    dispatch(sessionActions.restoreUser())
      .catch(() => {})
      .finally(() => setIsLoaded(true));
  }, [dispatch]);

  return (
    <>
      <Navigation
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        searchState={searchState}
        setSearchState={setSearchState}
      />
      <LoginModal />
      {/* A10: the skip link in the header jumps here. */}
      <main id="main" tabIndex={-1}>
        {isLoaded && (
          <Routes>
            <Route path="/" element={<Splash />} />
            <Route
              path="/home"
              element={<Home setSearchTerm={setSearchTerm} setSearchState={setSearchState} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </>
  );
}

export default App;
