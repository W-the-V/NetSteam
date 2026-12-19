import { useState, useRef, useEffect } from "react";
import { NavLink } from "react-router";
import { useSelector, useDispatch } from "react-redux";
import SearchModal from "../SearchModal";

import "./Navigation.css";
import src from "../../images/logotext.png";
import DropDown from "../DropDown";
import DeveloperButton from "../DeveloperButton";
import { ACCOUNT_MENU_ID, ABOUT_MENU_ID } from "../DropDown/menuHandlers";
import {
  activateLogin,
  deactivateLogin,
  deactivateSignUp,
  deactivateProfile,
  deactivateFocus,
} from "../../store/Modals";

import * as sessionActions from "../../store/session";
import Icon from "../Icon";

// Which header menu is open: the profile menu, the About menu, or neither.
const MENU_PROFILE = "profile";
const MENU_ABOUT = "about";
const SEARCH_INPUT_ID = "site-search";

// Moves focus to the first link or button in a menu.
const focusFirstItem = (menu) => menu?.querySelector("a, button")?.focus();

function Navigation({ searchTerm, setSearchTerm, searchState, setSearchState }) {
  const dispatch = useDispatch();
  const sessionUser = useSelector((state) => state.session.user);
  const pictures = useSelector((state) => state.profile.pictures);
  const [openMenu, setOpenMenu] = useState(null);
  // A menu opened by click or keyboard stays open until it's dismissed; one
  // opened by hover closes when the pointer leaves it.
  const pinnedRef = useRef(false);
  const searchInputRef = useRef(null);
  const triggersRef = { [MENU_PROFILE]: useRef(null), [MENU_ABOUT]: useRef(null) };
  const menusRef = { [MENU_PROFILE]: useRef(null), [MENU_ABOUT]: useRef(null) };

  const closeMenu = () => {
    pinnedRef.current = false;
    setOpenMenu(null);
  };
  // Escape, or a choice that needs focus back on the menu button.
  const closeMenuAndFocus = (which) => {
    closeMenu();
    triggersRef[which].current?.focus();
  };

  // A2: the menu buttons open on click, Enter or Space (and still on hover).
  const hoverMenu = (which) => {
    if (!pinnedRef.current) setOpenMenu(which);
  };
  const clickMenu = (which) => {
    if (openMenu === which && pinnedRef.current) return closeMenu();
    pinnedRef.current = true;
    setOpenMenu(which);
  };
  const triggerKeyDown = (which, e) => {
    if (e.key === "Escape" && openMenu === which) {
      e.preventDefault();
      closeMenu();
    }
  };

  // When a menu is opened by click or keyboard, focus its first item.
  useEffect(() => {
    if (openMenu && pinnedRef.current) focusFirstItem(menusRef[openMenu].current);
    // Only re-run when a different menu opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openMenu]);

  // A pinned menu closes on a click anywhere outside it and its button.
  useEffect(() => {
    if (!openMenu) return undefined;
    const onPointerDown = (e) => {
      const inside = [menusRef[openMenu].current, triggersRef[openMenu].current].some((el) => el?.contains(e.target));
      if (!inside) closeMenu();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openMenu]);

  // Opening or closing search clears the term when it closes.
  const toggleSearch = () => {
    if (searchState) {
      setSearchTerm("");
      setSearchState(false);
      return;
    }
    setSearchState(true);
    searchInputRef.current?.focus();
  };
  const closeSearch = () => {
    setSearchTerm("");
    setSearchState(false);
  };
  const closeSearchAndFocus = () => {
    closeSearch();
    searchInputRef.current?.focus();
  };

  const onSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setSearchState(true);
    // Results open over the page, so close anything else that's open.
    dispatch(deactivateFocus());
    dispatch(deactivateProfile());
  };
  const onSearchKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeSearch();
    }
  };

  const login = () => {
    dispatch(deactivateSignUp());
    dispatch(activateLogin());
  };
  const demoLogin = async () => {
    try {
      await dispatch(sessionActions.login({ credential: "demo@demo.com", password: "password" }));
      dispatch(deactivateSignUp());
      dispatch(deactivateLogin());
    } catch {
      // Let the user retry from the login modal, which shows server errors.
      login();
    }
  };
  const homeClick = () => {
    closeSearch();
    dispatch(deactivateProfile());
    dispatch(deactivateFocus());
  };

  const avatar =
    pictures[sessionUser?.profilePictureId]?.imageLink || sessionUser?.ProfilePicture?.imageLink;

  return (
    <>
      <header className="navOuterShell">
        <a className="skipLink" href="#main">
          Skip to content
        </a>
        <nav className="navBar" aria-label="Main">
          <NavLink end to="/" className="homeLink" onClick={homeClick} aria-label="NetSteam home">
            <span className="homeButton">
              <img className="logoText" src={src} alt=""></img>
            </span>
          </NavLink>
          {sessionUser && (
            <div className="rightNavShell">
              <div className={searchState ? "searchBtnShell active" : "searchBtnShell"}>
                <button
                  type="button"
                  className="searchIcoShell plainButton"
                  onClick={toggleSearch}
                  aria-label={searchState ? "Close search" : "Search"}
                  aria-expanded={searchState}
                  aria-controls={SEARCH_INPUT_ID}
                >
                  <Icon name="search" className="searchBtnIcon" />
                </button>
                <input
                  ref={searchInputRef}
                  id={SEARCH_INPUT_ID}
                  type="search"
                  className="searchInputBox"
                  placeholder="Type to search by title or genre"
                  aria-label="Search videos by title or genre"
                  autoComplete="off"
                  value={searchTerm}
                  onChange={onSearchChange}
                  onKeyDown={onSearchKeyDown}
                  // Collapsed, the box is hidden; the Search button opens it.
                  tabIndex={searchState ? 0 : -1}
                ></input>
              </div>
              {/* Each menu sits next to its button, so it lines up under it at
                  any width and comes right after it in Tab order. */}
              <div className="menuAnchor">
                <button
                  ref={triggersRef[MENU_PROFILE]}
                  type="button"
                  className={openMenu === MENU_PROFILE ? "userNameShell plainButton active" : "userNameShell plainButton"}
                  aria-label="Account menu"
                  aria-expanded={openMenu === MENU_PROFILE}
                  aria-controls={ACCOUNT_MENU_ID}
                  onMouseEnter={() => hoverMenu(MENU_PROFILE)}
                  onClick={() => clickMenu(MENU_PROFILE)}
                  onKeyDown={(e) => triggerKeyDown(MENU_PROFILE, e)}
                >
                  <img src={avatar} className="profilePictureNav" alt=""></img>
                  <Icon name="caret-down" className="downArrow" />
                </button>
                <DropDown
                  menuRef={menusRef[MENU_PROFILE]}
                  triggerRef={triggersRef[MENU_PROFILE]}
                  open={openMenu === MENU_PROFILE}
                  onClose={closeMenu}
                  onEscape={() => closeMenuAndFocus(MENU_PROFILE)}
                  closeSearch={closeSearch}
                />
              </div>
              <div className="menuAnchor">
                <button
                  ref={triggersRef[MENU_ABOUT]}
                  type="button"
                  className={openMenu === MENU_ABOUT ? "navButton active" : "navButton"}
                  aria-expanded={openMenu === MENU_ABOUT}
                  aria-controls={ABOUT_MENU_ID}
                  onMouseEnter={() => hoverMenu(MENU_ABOUT)}
                  onClick={() => clickMenu(MENU_ABOUT)}
                  onKeyDown={(e) => triggerKeyDown(MENU_ABOUT, e)}
                >
                  About
                  <Icon name="caret-down" className="downArrow" />
                </button>
                <DeveloperButton
                  menuRef={menusRef[MENU_ABOUT]}
                  triggerRef={triggersRef[MENU_ABOUT]}
                  open={openMenu === MENU_ABOUT}
                  onClose={closeMenu}
                  onEscape={() => closeMenuAndFocus(MENU_ABOUT)}
                />
              </div>
            </div>
          )}
          {!sessionUser && (
            <div className="rightNavShell">
              <button type="button" className="navButton" onClick={login}>
                Login
              </button>
              <button type="button" className="navButton" onClick={demoLogin}>
                Demo
              </button>
            </div>
          )}
        </nav>
        {searchTerm && <SearchModal searchTerm={searchTerm} onClose={closeSearchAndFocus} />}
      </header>
    </>
  );
}

export default Navigation;
