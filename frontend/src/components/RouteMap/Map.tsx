import { LatLngBounds, LatLngBoundsExpression } from "leaflet";
import { useEffect, useRef } from "react";
import { LayerGroup, LayersControl, MapContainer, useMap, ZoomControl } from "react-leaflet";
import { World } from "zwift-data";
import { worldConfigs } from "../../constants/worldConfigs";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { useSettings } from "../../hooks/useSettings";
import { LocationState } from "../../services/location-state";
import { DistanceStream, LatLngStream, Place } from "../../types";
import { getBounds } from "../../util/bounds";
import { usePrefetchRoads } from "./custom-route/usePrefetchRoads";
import { Fog } from "./Fog";
import styles from "./index.module.scss";
import { Markers } from "./Markers";
import { OverlayDebugRoads } from "./overlays/OverlayDebugRoad";
import { OverlayDebugSurfaces } from "./overlays/OverlayDebugSurfaces";
import { OverlayHeatmap } from "./overlays/OverlayHeatmap";
import { OverlayNone } from "./overlays/OverlayNone";
import { OverlaySegments } from "./overlays/OverlaySegments";
import { OverlaySurfaces } from "./overlays/OverlaySurfaces";
import { HoverStateOverlay } from "./HoverStateOverlay";
import { RoutePosition } from "./RoutePosition";
import { WorldImage } from "./WorldImage";

interface Props {
  state: LocationState;
  world: World;
  routeStreams?: {
    latlng: LatLngStream;
    distance: DistanceStream;
  };
  place?: Place;
}

export function Map({ state, world, routeStreams, place }: Props) {
  usePrefetchRoads(state);
  const [overlay, setOverlay] = useSettings((state) => [state.overlay, state.setOverlay]);

  const worldConfig = worldConfigs[world.slug];

  return (
    <MapContainer
      bounds={world.bounds}
      maxBounds={world.bounds}
      style={{ backgroundColor: worldConfig.backgroundColor }}
      zoomSnap={0.5}
      maxZoom={19}
      className={styles.MapContainer}
      zoomControl={false}
    >
      <MapViewport stateType={state.type} world={world} routeStreams={routeStreams} place={place} />
      <ZoomControl position="topright" />
      <WorldImage world={world} />
      <HoverStateOverlay />
      {state.type === "fog" ? (
        <Fog state={state} />
      ) : (
        <>
          <LayersControl position="topright">
            <LayersControl.BaseLayer name="None" checked={overlay === "none"}>
              <LayerGroup eventHandlers={{ add: () => setOverlay("none") }}>
                <OverlayNone state={state} streams={routeStreams} />
              </LayerGroup>
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name="Segments" checked={overlay === "segments"}>
              <LayerGroup eventHandlers={{ add: () => setOverlay("segments") }}>
                <OverlaySegments state={state} streams={routeStreams} />
              </LayerGroup>
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name="Surfaces" checked={overlay === "surfaces"}>
              <LayerGroup eventHandlers={{ add: () => setOverlay("surfaces") }}>
                <OverlaySurfaces state={state} streams={routeStreams} />
              </LayerGroup>
            </LayersControl.BaseLayer>

            <OverlayDebugSurfaces world={world} />
            <OverlayDebugRoads world={world} />
            <OverlayHeatmap world={world} />
          </LayersControl>

          <RoutePosition streams={routeStreams} />
          <Markers state={state} streams={routeStreams} />
        </>
      )}
    </MapContainer>
  );
}

function MapViewport({
  stateType,
  world,
  routeStreams,
  place,
}: Omit<Props, "state"> & { stateType: LocationState["type"] }) {
  const map = useMap();
  const prefersReducedMotion = usePrefersReducedMotion();
  const firstLoad = useRef(true);

  useEffect(() => {
    const minZoom = map.getBoundsZoom(world.bounds, false);
    map.setMinZoom(minZoom);
  }, [map, world.bounds]);

  useEffect(() => {
    // The initial fit also applies when StrictMode replays the mounting effects.
    firstLoad.current = true;
  }, [map]);

  useEffect(() => {
    map.invalidateSize();

    let bounds: LatLngBoundsExpression;
    if (stateType === "default" || stateType === "fog") {
      bounds = worldConfigs[world.slug].initialBounds;
    } else if (routeStreams) {
      // Keep the user's view while they edit a custom route.
      if (stateType === "custom-route" && !firstLoad.current) {
        return;
      }
      bounds = getBounds(routeStreams.latlng);
    } else if (place) {
      bounds = new LatLngBounds(place.position, place.position);
    } else {
      return;
    }

    if (firstLoad.current || prefersReducedMotion) {
      map.fitBounds(bounds, { animate: false });
    } else {
      map.flyToBounds(bounds);
    }
    firstLoad.current = false;
  }, [map, routeStreams, place, world, stateType, prefersReducedMotion]);

  return null;
}
