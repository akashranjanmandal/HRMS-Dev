/* eslint-disable @next/next/no-img-element */

/** The company wordmark. `onDark` is for surfaces that are dark in both themes. */
export function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 flex-none">
      <picture>
        {!onDark && <source srcSet="/logo-light.png" media="(prefers-color-scheme: dark)" />}
        <img src={onDark ? "/logo-light.png" : "/logo-dark.png"} alt="Xetalabs" width={72} height={23} />
      </picture>
      <span className="text-sm font-semibold pl-2.5" style={{ borderLeft: "1px solid currentColor", opacity: 0.75 }}>
        HRMS
      </span>
    </span>
  );
}
