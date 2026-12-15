interface BrandLogoProps {
  size?: number
  alt?: string
}

export default function BrandLogo({ size = 36, alt = 'CampusConnect AI Logo' }: BrandLogoProps) {
  return (
    <img
      src="/logo.webp"
      alt={alt}
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        background: 'transparent',
        display: 'block',
        flexShrink: 0,
      }}
    />
  )
}
