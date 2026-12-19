import { useState, useId } from "react";
import { useDispatch, useSelector } from "react-redux";
import Modal from "react-modal";

import { deactivateProfile } from "../../store/Modals";
import { edit } from "../../store/session";
import FormErrors from "../FormErrors";
import Icon from "../Icon";
import "./Profile.css";

// The form lives in its own component so its state starts fresh from the
// current user every time the modal opens (react-modal unmounts it on close).
function ProfileForm({ sessionUser, pictures, onDone }) {
  const dispatch = useDispatch();
  const [userName, setUsername] = useState(sessionUser.username);
  const [confirmUserName, setConfirmUserName] = useState(sessionUser.username);
  const [pictureId, setPictureId] = useState(sessionUser.profilePictureId);
  const [errors, setErrors] = useState("");
  const id = useId();
  // The shared demo account's username is locked on the server (S6).
  const isDemo = sessionUser.email?.toLowerCase() === "demo@demo.com";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (userName !== confirmUserName) {
      return setErrors("Usernames must match");
    }
    try {
      const res = await dispatch(edit({ username: userName, profilePictureId: pictureId }));
      if (res.errors) return setErrors(res.errors);
    } catch (res) {
      return setErrors(res?.data?.errors?.[0] || "Your profile couldn't be saved. Please try again.");
    }
    setErrors("");
    onDone();
  };

  const pictureList = Object.values(pictures);
  const hasErrors = Boolean(errors);
  const describedBy = [isDemo && `${id}-demo`, hasErrors && `${id}-errors`].filter(Boolean).join(" ") || undefined;

  return (
    <div className="profileOuterShell">
      <div className="profileTitle">
        <h2 className="profileTitleInner plainHeading">Edit Profile</h2>
        <button type="button" className="profileCloseIco plainButton" onClick={onDone} aria-label="Close">
          <Icon name="close" />
        </button>
      </div>
      <div className="profilePictureShell">
        <img src={pictures[pictureId]?.imageLink} className="userProfilePicture" alt=""></img>
        <form className="profileForm" id={`${id}-form`} onSubmit={handleSubmit}>
          <div className="profileInputTextShell">
            <label className="profileInputTextLabel" htmlFor={`${id}-username`}>
              Change Username :{" "}
            </label>
            <input
              id={`${id}-username`}
              type="text"
              value={userName}
              readOnly={isDemo}
              className="profileInputText"
              maxLength="30"
              autoComplete="username"
              aria-describedby={describedBy}
              onChange={(e) => setUsername(e.target.value)}
            ></input>
          </div>
          <div className="profileInputTextShell">
            <label className="profileInputTextLabel" htmlFor={`${id}-confirm`}>
              {" "}
              Confirm Username :{" "}
            </label>
            <input
              id={`${id}-confirm`}
              type="text"
              value={confirmUserName}
              readOnly={isDemo}
              maxLength="30"
              className="profileInputText"
              autoComplete="off"
              aria-describedby={describedBy}
              onChange={(e) => setConfirmUserName(e.target.value)}
            ></input>
          </div>
          {isDemo && (
            <div className="profileBtnText" id={`${id}-demo`}>
              The demo account&apos;s username can&apos;t be changed.
            </div>
          )}
          <div className="profileBtnShell">
            <FormErrors id={`${id}-errors`} errors={errors} className="formErrors profileBtnText" />
            <button type="submit" className="changeProfileBtn">
              Submit
            </button>
          </div>
        </form>
      </div>
      <h3 className="chooseTitle plainHeading" id={`${id}-pictures`}>
        Select Profile Picture
      </h3>
      <div className="pictureShell" role="group" aria-labelledby={`${id}-pictures`}>
        {pictureList.map((picture, index) => (
          <button
            key={picture.id}
            type="button"
            className="pictureButton plainButton"
            aria-pressed={picture.id === pictureId}
            onClick={() => setPictureId(picture.id)}
          >
            <img
              className={picture.id === pictureId ? "selectPicture active" : "selectPicture"}
              src={picture.imageLink}
              alt={`Avatar ${index + 1}`}
            ></img>
          </button>
        ))}
      </div>
    </div>
  );
}

function Profile() {
  const dispatch = useDispatch();
  const profileState = useSelector((state) => state.modal.profile);
  const sessionUser = useSelector((state) => state.session.user);
  const pictures = useSelector((state) => state.profile.pictures);
  const close = () => dispatch(deactivateProfile());

  return (
    <Modal
      isOpen={profileState}
      onRequestClose={close}
      contentLabel="Edit profile"
      className="profileInner"
      overlayClassName="profileOuter"
    >
      <ProfileForm sessionUser={sessionUser} pictures={pictures} onDone={close} />
    </Modal>
  );
}
export default Profile;
