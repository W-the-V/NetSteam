import { useState, useId } from "react";
import { useDispatch, useSelector } from "react-redux";
import Modal from "react-modal";

import {
  deactivateSignUp,
  deactivateLogin,
  activateLogin,
} from "../../store/Modals";
import * as sessionActions from "../../store/session";
import FormErrors from "../FormErrors";
import logo from "../../images/logotext.png";

Modal.setAppElement(document.getElementById("root"));

function SignUpModal({ email, setEmail }) {
  const dispatch = useDispatch();
  const signUpState = useSelector((state) => state.modal.signup);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState([]);
  const id = useId();
  const describedBy = errors.length ? `${id}-errors` : undefined;
  const onclick = () => {
    dispatch(deactivateSignUp());
  };
  const demoLogin = async () => {
    setErrors([]);
    try {
      await dispatch(sessionActions.login({ credential: "demo@demo.com", password: "password" }));
    } catch (res) {
      return setErrors(res?.data?.errors || ["Demo login failed. Please try again."]);
    }
    dispatch(deactivateSignUp());
    dispatch(deactivateLogin());
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    let res;
    if (password === confirmPassword) {
      setErrors([]);
      res = await dispatch(
        sessionActions.signup({
          email,
          username,
          password,
        })
      ).catch((res) => {
        setErrors(res?.data?.errors || ["Sign up failed. Please try again."]);
      });
    } else setErrors(["Passwords must match"]);
    if (res) {
      dispatch(deactivateLogin());
      dispatch(deactivateSignUp());
    }
    return res;
  };
  const changeForm = () => {
    dispatch(deactivateSignUp());
    dispatch(activateLogin());
  };

  return (
    <>
      <div className="SignUpForm">
        <Modal
          isOpen={signUpState}
          onRequestClose={onclick}
          contentLabel="Sign up"
          className="defaultInner authDialog"
          overlayClassName="defaultOuter"
        >
          <div className="LoginShell authSplit">
            <div className="authArt">
              <img className="authArtLogo" src={logo} alt="" />
              <p className="authArtText">Join NetSteam to rate trailers and share your reviews.</p>
            </div>
            <div className="authMain">
              <div className="formTitle">
                <h2>Sign Up</h2>
              </div>
              <form className="LoginForm" onSubmit={handleSubmit}>
                <FormErrors id={`${id}-errors`} errors={errors} />
                <div className="inputBox">
                  <label htmlFor={`${id}-email`}>Email</label>
                  <input
                    id={`${id}-email`}
                    type="email"
                    autoComplete="email"
                    aria-describedby={describedBy}
                    value={email}
                    className="formInput"
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="inputBox">
                  <label htmlFor={`${id}-username`}>Username</label>
                  <input
                    id={`${id}-username`}
                    type="text"
                    autoComplete="username"
                    aria-describedby={describedBy}
                    value={username}
                    className="formInput"
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="inputBox">
                  <label htmlFor={`${id}-password`}>Password</label>
                  <input
                    id={`${id}-password`}
                    type="password"
                    autoComplete="new-password"
                    aria-describedby={describedBy}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="formInput"
                  />
                </div>
                <div className="inputBox">
                  <label htmlFor={`${id}-confirm`}>Confirm Password</label>
                  <input
                    id={`${id}-confirm`}
                    type="password"
                    autoComplete="new-password"
                    aria-describedby={describedBy}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="formInput"
                  />
                </div>
                <button className="modalButton" type="submit">
                  Sign Up
                </button>
                <div className="modalFooter">
                  <button type="button" className="modalFooterText plainButton" onClick={changeForm}>
                    Already have an account? Login
                  </button>
                  <button type="button" className="modalFooterText plainButton" onClick={demoLogin}>
                    Login as Demo User
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Modal>
      </div>
    </>
  );
}
export default SignUpModal;
