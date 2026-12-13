const avatarHues = [350, 207, 150, 44, 271, 321, 237, 26];

type AvatarProps = {
  name: string;
  image: string | null;
  size: number;
};

export function GetAvatar({ name, image, size }: AvatarProps) {
  if (!name) return null;

  const avatarStyle = {
    width: `${size}px`,
    height: `${size}px`,
    minWidth: `${size}px`,
    minHeight: `${size}px`,
  };

  if (image) {
    return (
      <img
        src={image}
        alt={name}
        style={avatarStyle}
        className="shrink-0 rounded-full object-cover"
      />
    );
  }

  const index =
    [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
    avatarHues.length;

  const letter = [...name.trim()][0]?.toUpperCase() ?? "?";

  return (
    <div
      style={{
        ...avatarStyle,
        backgroundColor: `color-mix(in srgb, hsl(${avatarHues[index]} 74% 56%) 26%, var(--bg-content))`,
      }}
      className="flex shrink-0 items-center justify-center rounded-full text-sm font-semibold text-primary"
      aria-label={name}
    >
      {letter}
    </div>
  );
}
