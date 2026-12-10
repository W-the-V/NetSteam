// A list of form errors in a live region (A8). The region is always rendered
// so screen readers announce errors as soon as they appear. Point inputs at
// `id` with aria-describedby while there are errors.
function FormErrors({ id, errors, className = "formErrors" }) {
  const list = Array.isArray(errors) ? errors : errors ? [errors] : [];
  return (
    <div id={id} role="alert" className={className}>
      {list.length > 0 && (
        <ul>
          {list.map((error) => (
            <li className="modalErrors" key={error}>
              {error}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
export default FormErrors;
