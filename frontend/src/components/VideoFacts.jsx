// The "All Reviews / Release Date / ..." block beside a trailer.
//
// It's laid out as a column of labels next to a column of values. Read in
// order, that comes out as all the labels and then all the values, so the
// label column is hidden from screen readers and each value carries its own
// hidden label instead (A10, WCAG 1.3.1). `children` go under the values.
function VideoFacts({ video, score, onGenre, children }) {
  const facts = [
    ["Release Date", video?.releaseDate],
    ["Developer", video?.developer],
    ["Publisher", video?.publisher],
  ];
  return (
    <div className="reviewOuterShell">
      <div className="reviewTitleBox" aria-hidden="true">
        <div className="reviewTitles">All Reviews:</div>
        {facts.map(([label]) => (
          <div className="reviewTitles" key={label}>
            {label}:
          </div>
        ))}
        <div className="reviewTitles reviewGenre">Genre:</div>
      </div>
      <div className="reviewDataBox">
        <div className="reviewData">
          <span className="visuallyHidden">All reviews: </span>
          {score?.score}
          {score?.score !== "No Reviews Yet" ? <div className="totalReviewText">({score?.total} Reviews)</div> : null}
        </div>
        {facts.map(([label, value]) => (
          <div className="reviewData" key={label}>
            <span className="visuallyHidden">{label}: </span>
            {value}
          </div>
        ))}
        {video?.Genre && (
          <button type="button" className="genreButton" onClick={() => onGenre(video.Genre.type)}>
            <span className="visuallyHidden">Genre: </span>
            {video.Genre.type}
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
export default VideoFacts;
