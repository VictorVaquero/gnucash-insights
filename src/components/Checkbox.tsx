import { HTMLProps, useEffect, useRef } from "react";

export function Checkbox({
  indeterminate,
  className = "",
  ...rest
}: { indeterminate?: boolean } & HTMLProps<HTMLInputElement>) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current && typeof indeterminate === "boolean") {
      ref.current.indeterminate = !rest.checked && indeterminate;
    }
  }, [indeterminate, rest.checked]);

  return (
    <input type="checkbox" ref={ref} className={className + " size-4 cursor-pointer"} {...rest} />
  );
}
