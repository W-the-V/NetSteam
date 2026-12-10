import { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Navigate } from "react-router";
import SignUpModal from "../SignUpModal";
import { deactivateLogin, activateSignUp } from "../../store/Modals";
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
  if (sessionUser) {
    return <Navigate to="/home" replace />;
  }
  return (
    <div className="splashShell">
      <SignUpModal email={email} setEmail={setEmail} />
      <div className="splashTitleShell">
        <h1 className="splashTitle plainHeading">Video game trailers, information, discussion, and more.</h1>
        <div className="splashInputShell">
          <form className="splashInputInner" onSubmit={signup} aria-label="Get started">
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
              placeholder="Email address"
            ></input>
            <button type="submit" className="splashButton">
              Get Started
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
export default Splash;
