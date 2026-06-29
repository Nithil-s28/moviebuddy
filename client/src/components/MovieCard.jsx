import { useNavigate } from 'react-router-dom';

const GENRES = {
  1: 'Action',
  2: 'Adventure',
  3: 'Animation',
  4: 'Comedy',
  5: 'Crime',
  6: 'Documentary',
  7: 'Drama',
  8: 'Family',
  9: 'Fantasy',
  10: 'History',
  11: 'Horror',
  12: 'Music',
  13: 'Mystery',
  14: 'Romance',
  15: 'Sci-Fi',
  16: 'Thriller',
  17: 'War',
  18: 'Western',
};

function StarRating({ rating }) {
  const stars = Math.round((rating / 10) * 5);
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((s) => (
        <svg
          key={s}
          className={`w-3 h-3 ${s <= stars ? 'text-cinema-orange' : 'text-cinema-subtle'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
      <span className="text-cinema-muted text-xs ml-1">{rating?.toFixed(1)}</span>
    </div>
  );
}

export default function MovieCard({ movie }) {
  const navigate = useNavigate();

  const handleClick = () => navigate(`/movie/${movie.id}`);

  return (
    <div
      onClick={handleClick}
      className="card card-hover cursor-pointer group animate-fade-in"
    >
      {/* Poster */}
      <div className="relative overflow-hidden aspect-[2/3]">
        {movie.poster ? (
          <img
            src={movie.poster}
            alt={movie.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-cinema-card text-cinema-subtle">
            <span className="text-5xl">🎬</span>
          </div>
        )}
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
        {/* Year badge */}
        {movie.year && (
          <div className="absolute top-2 right-2">
            <span className="tag-gray text-xs">{movie.year}</span>
          </div>
        )}
        {/* Rating overlay at bottom */}
        {movie.rating && (
          <div className="absolute bottom-2 left-2">
            <StarRating rating={movie.rating} />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-3 space-y-2">
        <h3 className="font-semibold text-cinema-text text-sm leading-tight line-clamp-2 group-hover:text-cinema-orange transition-colors">
          {movie.title}
        </h3>

        {/* Genres */}
        {movie.genres && movie.genres.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {movie.genres.slice(0, 2).map((g) => (
              <span key={g} className="tag-gray text-xs">
                {g}
              </span>
            ))}
          </div>
        )}

        {/* Find Buddies button */}
        <button
          onClick={(e) => { e.stopPropagation(); navigate(`/movie/${movie.id}`); }}
          className="w-full btn-primary text-sm py-2 mt-1"
        >
          Find Buddies 🍿
        </button>
      </div>
    </div>
  );
}
