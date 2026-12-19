import { ABOUT_MENU_ID, menuHandlers } from "../DropDown/menuHandlers";
import "./DeveloperButton.css";
import Icon from "../Icon";

const LINKS = [
  ["Wiki", "https://github.com/W-the-V/NetSteam/wiki"],
  ["GitHub", "https://github.com/W-the-V"],
  ["LinkedIn", "https://www.linkedin.com/in/walter-hills-a52535205/"],
];

// The About menu: links to the project wiki, GitHub and LinkedIn.
function DeveloperButton({ open, onClose, onEscape, menuRef, triggerRef }) {
  return (
    <div
      ref={menuRef}
      id={ABOUT_MENU_ID}
      className={open ? "abtDropDownOuterShell" : "abtDropDownOuterShell hiddenComment"}
      onMouseLeave={onClose}
      {...menuHandlers({ triggerRef, onClose, onEscape })}
    >
      <Icon name="caret-up" className="abtUpCaret" />
      <ul className="abtDropDownShell">
        {LINKS.map(([label, href]) => (
          <li className="dropDownBtn" key={label}>
            <a className="aboutLink" target="_blank" rel="noreferrer" href={href}>
              {label}
              <span className="visuallyHidden"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default DeveloperButton;
