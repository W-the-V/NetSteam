import { useState, useId } from "react";
import Modal from "react-modal";
import { useDispatch, useSelector } from "react-redux";
import {
  activateSignUp,
  deactivateLogin,
  deactivateSignUp,
} from "../../store/Modals";
import * as sessionActions from "../../store/session";
import FormErrors from "../FormErrors";
import logo from "../../images/logotext.png";

Modal.setAppElement(document.getElementById("root"));

const LoginModal = () => {
  const dispatch = useDispatch();
  const loginState = useSelector((state) => state.modal.login);
  const [credential, setCredential] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState([]);
  const id = useId();
  const describedBy = errors.length ? `${id}-errors` : undefined;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);
    let res = await dispatch(
      sessionActions.login({ credential, password })
    ).catch((res) => {
      setErrors(res?.data?.errors || ["Login failed. Please try again."]);
    });
    if (res) {
      dispatch(deactivateLogin());
      dispatch(deactivateSignUp());
    }

    return res;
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

  const onclick = () => {
    dispatch(deactivateLogin());
  };
  const changeForm = () => {
    dispatch(deactivateLogin());
    dispatch(activateSignUp());
  };

  return (
    <>
      <Modal
        isOpen={loginState}
        onRequestClose={onclick}
        contentLabel="Login"
        className="defaultInner authDialog"
        overlayClassName="defaultOuter"
      >
        <div className="LoginShell authSplit">
          <div className="authArt">
            <img className="authArtLogo" src={logo} alt="" />
            <p className="authArtText">Watch the newest trailers, then tell everyone what you think.</p>
          </div>
          <div className="authMain">
            <div className="formTitle">
              <h2>Login</h2>
            </div>
            <form className="LoginForm" onSubmit={handleSubmit}>
              <FormErrors id={`${id}-errors`} errors={errors} />
              <div className="inputBox">
                <label htmlFor={`${id}-credential`}>Username or Email</label>
                <input
                  id={`${id}-credential`}
                  type="text"
                  autoComplete="username"
                  aria-describedby={describedBy}
                  value={credential}
                  onChange={(e) => setCredential(e.target.value)}
                  required
                  className="formInput"
                />
              </div>
              <div className="inputBox">
                <label htmlFor={`${id}-password`}>Password</label>
                <input
                  id={`${id}-password`}
                  type="password"
                  autoComplete="current-password"
                  aria-describedby={describedBy}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="formInput"
                />
              </div>
              <button className="modalButton" type="submit">
                Login
              </button>
              <div className="modalFooter">
                <button type="button" className="modalFooterText plainButton" onClick={changeForm}>
                  Don&apos;t have an account yet? Sign Up
                </button>
                <button type="button" className="modalFooterText plainButton" onClick={demoLogin}>
                  Login as Demo User
                </button>
              </div>
            </form>
          </div>
        </div>
      </Modal>
    </>
  );
};
export default LoginModal;
