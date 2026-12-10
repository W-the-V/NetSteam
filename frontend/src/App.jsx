import React, { useState, useEffect } from "react";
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
    dispatch(sessionActions.restoreUser()).then(() => setIsLoaded(true));
  }, [dispatch]);

  return (
    <>
      <Navigation
        isLoaded={isLoaded}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        searchState={searchState}
        setSearchState={setSearchState}
      />
      <LoginModal />
      {isLoaded && (
        <Routes>
          <Route path="/" element={<Splash />} />
          <Route
            path="/home"
            element={
              <Home
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                searchState={searchState}
                setSearchState={setSearchState}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  );
}

export default App;
