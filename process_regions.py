#!/usr/bin/env python3
"""
process_regions.py
─────────────────
Compute per-region wind climatology from ERA5 monthly averages + Regiones.geojson.

Outputs regions_wind_data.json consumed by the web viewer.

Wind conventions (WMO):
  speed      = sqrt(u² + v²)
  direction  = atan2(-u, -v) × 180/π  (meteorological: FROM-direction, 0°=N, 90°=E)
  scalar mean = mean(speed)            (what an anemometer reads)
  vector mean = sqrt(ū² + v̄²)         (net transport)
  calm fraction = points where speed < 0.5 m/s
"""

import json
import math
import numpy as np
from pathlib import Path

# ── paths ───────────────────────────────────────────────────────────────
BASE      = Path(__file__).resolve().parent
WIND_JSON = BASE / "data" / "wind_data_full.json"
GEOJSON   = BASE.parent.parent / "Regiones.geojson"
OUT_JSON  = BASE / "data" / "regions_wind_data.json"

# ── constants ───────────────────────────────────────────────────────────
N_DIR  = 16                       # directional sectors
DIR_WIDTH = 360.0 / N_DIR        # 22.5° per sector
SPEED_BINS = [0, 2, 4, 6, 8, 10, 99]   # edges → 0-2, 2-4, 4-6, 6-8, 8-10, 10+
SPEED_LABELS = ["0-2", "2-4", "4-6", "6-8", "8-10", "10+"]
DIR_LABELS = ["N","NNE","NE","ENE","E","ESE","SE","SSE",
              "S","SSW","SW","WSW","W","WNW","NW","NNW"]
MONTHS_ES = ["Ene","Feb","Mar","Abr","May","Jun",
             "Jul","Ago","Sep","Oct","Nov","Dic"]


# ── point-in-polygon (ray casting) ─────────────────────────────────────
def point_in_polygon(lon, lat, polygon):
    """Ray-casting algorithm. polygon = list of [lon, lat] rings."""
    inside = False
    for ring in polygon:
        n = len(ring)
        for i in range(n):
            x1, y1 = ring[i]
            x2, y2 = ring[(i + 1) % n]
            if ((y1 > lat) != (y2 > lat)) and \
               (lon < (x2 - x1) * (lat - y1) / (y2 - y1 + 1e-30) + x1):
                inside = not inside
    return inside


def geometry_contains_point(geom, lon, lat):
    """Handle Polygon or MultiPolygon."""
    if geom["type"] == "Polygon":
        return point_in_polygon(lon, lat, geom["coordinates"])
    elif geom["type"] == "MultiPolygon":
        return any(point_in_polygon(lon, lat, poly) for poly in geom["coordinates"])
    return False


# ── wind meteorology ────────────────────────────────────────────────────
def wind_speed(u, v):
    return math.sqrt(u * u + v * v)


def wind_direction(u, v):
    """Meteorological FROM-direction in degrees [0, 360)."""
    d = math.degrees(math.atan2(-u, -v))
    return d % 360.0


def direction_sector(theta, n=N_DIR):
    """Return sector index 0..n-1 for a given FROM-direction."""
    return int(theta / (360.0 / n)) % n


def build_rose_for_points(u_vals, v_vals):
    """Build a wind rose matrix [dir x speed_bin] as percentages from arrays of u,v."""
    rose = np.zeros((N_DIR, len(SPEED_BINS) - 1), dtype=int)
    for u, v in zip(u_vals, v_vals):
        spd = wind_speed(u, v)
        d = wind_direction(u, v)
        s_bin = min(int(spd / 2), len(SPEED_BINS) - 2)
        d_sec = direction_sector(d)
        rose[d_sec][s_bin] += 1
    total = len(u_vals)
    rose_pct = (rose / max(total, 1) * 100).round(2).tolist()
    dir_freq = [round(sum(rose_pct[d]), 2) for d in range(N_DIR)]
    return rose_pct, dir_freq


def monthly_stats_for_points(u_vals, v_vals):
    """Compute monthly statistics from arrays of u,v grid values."""
    speeds = np.array([wind_speed(u, v) for u, v in zip(u_vals, v_vals)])
    us = np.array(u_vals)
    vs = np.array(v_vals)
    u_mean = float(us.mean())
    v_mean = float(vs.mean())
    calm_pct = round(float((speeds < 0.5).sum()) / max(len(speeds), 1) * 100, 1)
    result_dir = wind_direction(u_mean, v_mean)
    return {
        "scalar_mean": round(float(speeds.mean()), 3),
        "vector_mean": round(wind_speed(u_mean, v_mean), 3),
        "speed_max": round(float(speeds.max()), 3),
        "speed_min": round(float(speeds.min()), 3),
        "speed_std": round(float(speeds.std()), 3),
        "u_mean": round(u_mean, 3),
        "v_mean": round(v_mean, 3),
        "resultant_direction": round(result_dir, 1),
        "calm_fraction_pct": calm_pct,
    }


# ── main ────────────────────────────────────────────────────────────────
def main():
    # load data
    with open(WIND_JSON) as f:
        wind = json.load(f)
    with open(GEOJSON) as f:
        regions = json.load(f)

    grid_lat = np.array(wind["header"]["grid"]["lat"])   # descending
    grid_lon = np.array(wind["header"]["grid"]["lon"])    # ascending

    months_data = wind["data"]  # 12 months

    result = {
        "source": "ECMWF ERA5 — Promedios multianuales 2010-2025",
        "variable": "Viento a 10 m",
        "speed_bins": SPEED_LABELS,
        "direction_labels": DIR_LABELS,
        "months": MONTHS_ES,
        "regions": {}
    }

    for feat in regions["features"]:
        region_name = feat["properties"]["REGION"]
        geom = feat["geometry"]

        # find grid points inside this region
        inside_indices = []
        for j, lat in enumerate(grid_lat):
            for i, lon in enumerate(grid_lon):
                if geometry_contains_point(geom, float(lon), float(lat)):
                    inside_indices.append((j, i))

        if not inside_indices:
            print(f"  ⚠ {region_name}: no grid points inside polygon, skipping")
            continue

        print(f"  ● {region_name}: {len(inside_indices)} grid points")

        # ── wind rose (all months pooled — climatological) ─────────────
        all_u, all_v = [], []
        for m_idx, m_data in enumerate(months_data):
            u_arr = m_data["u"]
            v_arr = m_data["v"]
            for j, i in inside_indices:
                all_u.append(u_arr[j][i])
                all_v.append(v_arr[j][i])

        rose_pct, dir_freq = build_rose_for_points(all_u, all_v)

        # ── monthly statistics + monthly roses ──────────────────────────
        monthly_stats = []
        monthly_roses = []

        for m_idx, m_data in enumerate(months_data):
            u_arr = m_data["u"]
            v_arr = m_data["v"]
            u_vals = [u_arr[j][i] for j, i in inside_indices]
            v_vals = [v_arr[j][i] for j, i in inside_indices]

            # stats
            ms = monthly_stats_for_points(u_vals, v_vals)
            ms["month"] = MONTHS_ES[m_idx]
            ms["month_number"] = m_idx + 1
            monthly_stats.append(ms)

            # monthly rose
            m_rose, m_dir_freq = build_rose_for_points(u_vals, v_vals)
            monthly_roses.append({
                "rose": m_rose,
                "direction_frequency_pct": m_dir_freq,
            })

        # ── annual summary ─────────────────────────────────────────────
        all_scalar = [ms["scalar_mean"] for ms in monthly_stats]
        all_u_means = [ms["u_mean"] for ms in monthly_stats]
        all_v_means = [ms["v_mean"] for ms in monthly_stats]

        annual = {
            "scalar_mean": round(np.mean(all_scalar), 3),
            "vector_mean": round(wind_speed(np.mean(all_u_means), np.mean(all_v_means)), 3),
            "speed_max_of_monthly_max": round(max(ms["speed_max"] for ms in monthly_stats), 3),
            "speed_min_of_monthly_min": round(min(ms["speed_min"] for ms in monthly_stats), 3),
            "u_mean": round(float(np.mean(all_u_means)), 3),
            "v_mean": round(float(np.mean(all_v_means)), 3),
            "resultant_direction": round(wind_direction(np.mean(all_u_means), np.mean(all_v_means)), 1),
        }

        result["regions"][region_name] = {
            "grid_points": len(inside_indices),
            "wind_rose": rose_pct,
            "direction_frequency_pct": dir_freq,
            "monthly": monthly_stats,
            "monthly_roses": monthly_roses,
            "annual": annual,
        }

    # save
    with open(OUT_JSON, "w") as f:
        json.dump(result, f, indent=2, ensure_ascii=False)

    print(f"\n✓ Saved {OUT_JSON}  ({OUT_JSON.stat().st_size / 1024:.1f} KB)")
    print(f"  Regions: {list(result['regions'].keys())}")


if __name__ == "__main__":
    main()
