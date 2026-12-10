import { useDispatch, useSelector } from "react-redux";
import { activateProfile, deactivateProfile, deactivateFocus } from "../../store/Modals";
import * as sessionActions from "../../store/session";
import { ACCOUNT_MENU_ID, menuHandlers } from "./menuHandlers";
import Icon from "../Icon";
import "./DropDown.css";

// The profile menu under the avatar: Profile and Log Out.
const DropDown = ({ open, onClose, onEscape, closeSearch, menuRef, triggerRef }) => {
  const dispatch = useDispatch();
  const profileState = useSelector((state) => state.modal.profile);

  const logout = () => {
    onClose();
    closeSearch();
    dispatch(deactivateProfile());
    dispatch(deactivateFocus());
    dispatch(sessionActions.logout()).catch(() => {
      // The session is cleared locally either way; nothing to show.
    });
  };
  const profileClick = () => {
    if (profileState) {
      dispatch(deactivateProfile());
      return;
    }
    // Focus the menu button first, so it gets focus back when the Profile
    // dialog closes (the menu item is hidden by then).
    onEscape();
    closeSearch();
    dispatch(deactivateFocus());
    dispatch(activateProfile());
  };
  return (
    <div
      ref={menuRef}
      id={ACCOUNT_MENU_ID}
      className={open ? "dropDownOuterShell" : "dropDownOuterShell hiddenComment"}
      onMouseLeave={onClose}
      {...menuHandlers({ triggerRef, onClose, onEscape })}
    >
      <Icon name="caret-up" className="upCaret" />
      <div className="dropDownShell">
        <button type="button" className="dropDownBtn plainButton" onClick={profileClick}>
          Profile
        </button>
        <button type="button" className="dropDownBtn plainButton" onClick={logout}>
          Log Out
        </button>
      </div>
    </div>
  );
};
export default DropDown;
