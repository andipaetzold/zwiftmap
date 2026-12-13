import { SimpleListItem } from "@react-md/list";
import { CircularProgress } from "@react-md/progress";
import { useId } from "react";

interface Props {
  small?: boolean;
}

export function LoadingSpinner({ small }: Props) {
  const id = useId();

  return (
    <CircularProgress
      id={id}
      circleStyle={{ stroke: "var(--rmd-theme-text-primary-on-background)" }}
      small={small}
    />
  );
}

export function LoadingSpinnerListItem({ small }: Props) {
  return (
    <SimpleListItem role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
      <LoadingSpinner small={small} />
    </SimpleListItem>
  );
}
