import { useState, useId, useRef, useEffect } from "react";
import FormErrors from "../FormErrors";
import Icon from "../Icon";
import "./CommentForm.css";

// Form for writing or editing a review. It keeps its own draft; the parent
// decides what happens on submit. `onSubmit({ recommend, commentText })`
// should return a promise; a rejection with `{ data: { errors } }` shows the
// server's messages.
const CommentForm = ({
  initialRecommend = true,
  initialText = "",
  submitLabel = "Post",
  videoTitle,
  onSubmit,
  onCancel,
}) => {
  const [recommend, setRecommend] = useState(initialRecommend);
  const [commentText, setCommentText] = useState(initialText);
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const id = useId();
  const textAreaRef = useRef(null);

  // Focus the text box when the form opens, so keyboard and screen-reader
  // users land in it (the button they pressed is gone or far away).
  useEffect(() => {
    textAreaRef.current?.focus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);
    setSaving(true);
    try {
      await onSubmit({ recommend, commentText });
    } catch (res) {
      setErrors(res?.data?.errors || ["Something went wrong. Please try again."]);
      setSaving(false);
    }
  };

  const hasErrors = errors.length > 0;
  const about = videoTitle ? ` ${videoTitle}` : " this trailer";

  return (
    <div className="commentOuterShell">
      <form className="commentForm" onSubmit={handleSubmit} aria-label={`Your review of${about}`}>
        {/* A9: two toggle buttons; the chosen one is outlined as well as colored. */}
        <div className="recommendShell" role="group" aria-labelledby={`${id}-question`}>
          <div className="ratingText" id={`${id}-question`}>
            Would you recommend this Trailer?
          </div>
          <button
            type="button"
            className={recommend ? "ratingImageUp addUp active" : "ratingImageUp addUp"}
            aria-pressed={recommend}
            aria-label="Recommended"
            onClick={() => setRecommend(true)}
          >
            <Icon name="thumbs-up" />
          </button>
          <button
            type="button"
            className={!recommend ? "ratingImageDown addDown active" : "ratingImageDown addDown"}
            aria-pressed={!recommend}
            aria-label="Not recommended"
            onClick={() => setRecommend(false)}
          >
            <Icon name="thumbs-down" />
          </button>
          <span className="choiceText" aria-hidden="true">
            {recommend ? "Recommended" : "Not recommended"}
          </span>
        </div>
        <FormErrors id={`${id}-errors`} errors={errors} />
        <label htmlFor={`${id}-text`} className="visuallyHidden">
          Review text
        </label>
        <textarea
          ref={textAreaRef}
          id={`${id}-text`}
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          className="commentTextEntry"
          maxLength={2000}
          required={true}
          aria-invalid={hasErrors || undefined}
          aria-describedby={hasErrors ? `${id}-errors` : undefined}
        />
        <div className="commentActions">
          <button type="submit" className="commentSubmit" disabled={saving}>
            {submitLabel}
          </button>
          {onCancel && (
            <button type="button" className="commentSubmit" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
export default CommentForm;
