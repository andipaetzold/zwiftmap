import { SimpleListItem } from "@react-md/list";
import { Typography } from "@react-md/typography";
import { withErrorBoundary } from "@sentry/react";
import { type SyntheticEvent, useCallback, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  type MouseHandlerDataParam,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SegmentType } from "zwift-data";
import { COLORS } from "../../constants";
import { useStore } from "../../hooks/useStore";
import { DistanceStream, ElevationStream, HoverStateType } from "../../types";
import { Distance } from "../Distance";
import { Elevation } from "../Elevation";
import { ElevationGradient } from "../ElevationGradient";

interface Props {
  distanceStream: DistanceStream;
  altitudeStream: ElevationStream;
  segments?: {
    range: [from: number, to: number];
    type: SegmentType;
  }[];
}

// max width the chart will be rendered
const TARGET_RESOLUTION = 750;

// Process touch movement immediately so it cannot restore hover after touchend.
const THROTTLED_EVENTS = ["mousemove"] as const;

function thinStream<T>(stream: T[]): T[] {
  const n = Math.max(1, Math.floor(stream.length / TARGET_RESOLUTION));
  return stream.filter((_v, i) => i % n === 0);
}

interface Data {
  distance: number;
  elevationRegular: number | undefined;
  elevationSegmentSprint: number | undefined;
  elevationSegmentKOM: number | undefined;
}

export const ElevationChart = withErrorBoundary(ElevationChartComponent, {});

function ElevationChartComponent({
  distanceStream,
  altitudeStream,
  segments = [],
}: Props) {
  const setHoverState = useStore((store) => store.setHoverState);
  const [currentDistance, setCurrentDistance] = useState<number | undefined>(
    undefined
  );
  const [currentAltitude, setCurrentAltitude] = useState<number | undefined>(
    undefined
  );

  const clearHover = useCallback(() => {
    setHoverState(undefined);
    setCurrentDistance(undefined);
    setCurrentAltitude(undefined);
  }, [setHoverState]);

  const data = useMemo(() => {
    const thinnedDistanceStream = thinStream(distanceStream);
    const thinnedAltitudeStream = thinStream(altitudeStream);

    let prevType: undefined | "regular" | "sprint" | "climb" = undefined;

    const result: Data[] = [];

    for (let i = 0; i < thinnedDistanceStream.length - 1; ++i) {
      const distanceInKM = thinnedDistanceStream[i] / 1_000;

      const currentType = (segments
        .filter((s) => s.type !== "segment")
        .find(
          ({ range: [from, to] }) => from <= distanceInKM && distanceInKM <= to
        )?.type ?? "regular") as "regular" | "sprint" | "climb";

      result.push({
        distance: distanceInKM,
        elevationRegular:
          currentType === "regular" || prevType === "regular"
            ? thinnedAltitudeStream[i]
            : undefined,
        elevationSegmentSprint:
          currentType === "sprint" || prevType === "sprint"
            ? thinnedAltitudeStream[i]
            : undefined,
        elevationSegmentKOM:
          currentType === "climb" || prevType === "climb"
            ? thinnedAltitudeStream[i]
            : undefined,
      });

      prevType = currentType;
    }

    return result;
  }, [distanceStream, altitudeStream, segments]);

  const handleChartMove = useCallback(
    (
      { isTooltipActive, activeTooltipIndex }: MouseHandlerDataParam,
      event: SyntheticEvent,
    ) => {
      if (event.type === "mousemove") {
        event.stopPropagation();
      }

      const point =
        isTooltipActive && activeTooltipIndex != null
          ? data[Number(activeTooltipIndex)]
          : undefined;

      if (!point) {
        clearHover();
        return;
      }

      setHoverState({
        type: HoverStateType.Distance,
        distance: point.distance,
      });
      setCurrentDistance(point.distance);
      setCurrentAltitude(
        point.elevationRegular ??
          point.elevationSegmentSprint ??
          point.elevationSegmentKOM,
      );
    },
    [clearHover, data, setHoverState],
  );

  return (
    <SimpleListItem aria-hidden="true">
      <div
        style={{ width: "100%", height: 100, marginBottom: "2em" }}
        onTouchCancel={clearHover}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 25, bottom: 15 }}
            baseValue="dataMin"
            accessibilityLayer={false}
            throttledEvents={THROTTLED_EVENTS}
            onMouseMove={handleChartMove}
            onMouseLeave={clearHover}
            onTouchMove={handleChartMove}
            onTouchEnd={clearHover}
          >
            <defs>
              <ElevationGradient />
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--rmd-form-text-border-color)"
            />
            <XAxis
              name="Distance"
              dataKey="distance"
              type="number"
              allowDecimals={false}
              tick={false}
              unit="km"
              domain={[0, "dataMax"]}
              hide={true}
            />
            <YAxis
              name="Elevation"
              type="number"
              allowDecimals={false}
              tickCount={5}
              domain={["dataMin", "auto"]}
              unit="m"
              hide={true}
            />
            <Tooltip
              content={TooltipContent}
              isAnimationActive={false}
              position={{ y: 10 }}
            />
            <Area
              type="monotone"
              dataKey="elevationRegular"
              stroke={COLORS.regular}
              fillOpacity={1}
              fill="url(#colorElevation)"
              unit="m"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="elevationSegmentSprint"
              stroke={COLORS.sprintSegment}
              fillOpacity={1}
              fill="url(#colorSegmentSprint)"
              unit="m"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="elevationSegmentKOM"
              stroke={COLORS.komSegment}
              fillOpacity={1}
              fill="url(#colorSegmentKOM)"
              unit="m"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
        <div style={{ display: "flex", gap: "1em" }}>
          <Typography type="body-2" style={{ whiteSpace: "nowrap" }}>
            Distance:{" "}
            {currentDistance !== undefined ? (
              <Distance distance={currentDistance} />
            ) : (
              "- km"
            )}
          </Typography>
          <Typography type="body-2" style={{ whiteSpace: "nowrap" }}>
            Altitude:{" "}
            {currentAltitude !== undefined ? (
              <Elevation elevation={currentAltitude} />
            ) : (
              "- m"
            )}
          </Typography>
        </div>
      </div>
    </SimpleListItem>
  );
}

function TooltipContent() {
  return null;
}
