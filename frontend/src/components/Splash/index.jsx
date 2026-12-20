import { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Navigate } from "react-router";
import SignUpModal from "../SignUpModal";
import { activateLogin, deactivateLogin, activateSignUp, deactivateSignUp } from "../../store/Modals";
import * as sessionActions from "../../store/session";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import "./Splash.css";

function Splash() {
  const [email, setEmail] = useState("");
  const dispatch = useDispatch();
  const sessionUser = useSelector((state) => state.session.user);
  useDocumentTitle("Video game trailers");

  const signup = (e) => {
    e.preventDefault();
    dispatch(deactivateLogin());
    dispatch(activateSignUp());
  };
  const login = () => {
    dispatch(deactivateSignUp());
    dispatch(activateLogin());
  };
  const demoLogin = async () => {
    try {
      await dispatch(sessionActions.login({ credential: "demo@demo.com", password: "password" }));
    } catch {
      // Let the user retry from the login dialog, which shows server errors.
      login();
    }
  };

  if (sessionUser) {
    return <Navigate to="/home" replace />;
  }
  return (
    <div className="splashShell">
      <SignUpModal email={email} setEmail={setEmail} />
      <div className="splashContent">
        <p className="splashEyebrow">Game trailers · Player reviews · Every genre</p>
        <h1 className="splashTitle plainHeading">Your next favorite game starts with a trailer.</h1>
        <form className="splashPill" onSubmit={signup} aria-label="Get started">
          <svg className="splashPillIcon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M3 7l9 6 9-6" />
          </svg>
          <label htmlFor="splash-email" className="visuallyHidden">
            Email address
          </label>
          <input
            id="splash-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="splashInput"
            placeholder="Enter your email"
          />
          <button type="submit" className="splashButton">
            Get started
          </button>
        </form>
        <p className="splashReassure">
          Free to join. Already have an account?{" "}
          <button type="button" className="splashLink plainButton" onClick={login}>
            Log in
          </button>
          <span aria-hidden="true" className="splashDot">
            ·
          </span>
          Just looking?{" "}
          <button type="button" className="splashLink plainButton" onClick={demoLogin}>
            Try the demo account
          </button>
        </p>
      </div>
    </div>
  );
}
export default Splash;
