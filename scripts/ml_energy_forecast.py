import json
import math
import re
import sys
import warnings
from datetime import timedelta

import numpy as np
import pandas as pd
from sklearn.ensemble import (
    ExtraTreesRegressor,
    GradientBoostingRegressor,
    HistGradientBoostingRegressor,
    RandomForestRegressor,
)
from sklearn.linear_model import HuberRegressor, Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

warnings.filterwarnings("ignore")

try:
    from lightgbm import LGBMRegressor
except Exception:
    LGBMRegressor = None

try:
    from xgboost import XGBRegressor
except Exception:
    XGBRegressor = None


def round_float(value, digits=4):
    try:
        if value is None or not math.isfinite(float(value)):
            return 0
        return round(float(value), digits)
    except Exception:
        return 0


def read_payload():
    raw = sys.stdin.read()
    if not raw.strip():
        return {}
    return json.loads(raw)


COUNTRY_SOLAR_PROFILES = {
    "US": {"solar_factor": 1.04, "temp_factor": 0.98, "latitude_abs": 37.1},
    "CHINA": {"solar_factor": 1.0, "temp_factor": 1.0, "latitude_abs": 35.9},
    "GERMANY": {"solar_factor": 0.82, "temp_factor": 0.9, "latitude_abs": 51.2},
    "AUSTRALIA": {"solar_factor": 1.22, "temp_factor": 1.08, "latitude_abs": 25.3},
    "INDIA": {"solar_factor": 1.18, "temp_factor": 1.15, "latitude_abs": 22.9},
    "UAE": {"solar_factor": 1.3, "temp_factor": 1.25, "latitude_abs": 24.4},
    "UK": {"solar_factor": 0.72, "temp_factor": 0.86, "latitude_abs": 54.0},
    "JAPAN": {"solar_factor": 0.94, "temp_factor": 0.98, "latitude_abs": 36.2},
}

CHINA_HOLIDAYS = {
    "2026-01-01", "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20",
    "2026-04-05", "2026-05-01", "2026-05-02", "2026-05-03", "2026-06-19",
    "2026-09-25", "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", "2026-10-05",
}
CHINA_MAKEUP_WORKDAYS = {"2026-02-14", "2026-02-28", "2026-09-20", "2026-10-10"}


def extract_float(record, key, remark_pattern=None):
    value = record.get(key)
    try:
        if value is not None and value != "":
            parsed = float(value)
            if math.isfinite(parsed):
                return parsed
    except Exception:
        pass
    if remark_pattern:
        match = re.search(remark_pattern, str(record.get("remark", "")))
        if match:
            try:
                parsed = float(match.group(1))
                if math.isfinite(parsed):
                    return parsed
            except Exception:
                pass
    return None


def infer_country(record):
    raw = str(record.get("country") or record.get("country_code") or record.get("region") or record.get("area") or record.get("source") or "").upper()
    if "GERMANY" in raw or "DE_" in raw:
        return "GERMANY"
    if "NREL" in raw or "PVDAQ" in raw or "USA" in raw or "US" in raw:
        return "US"
    if "CHINA" in raw or "CN" in raw:
        return "CHINA"
    if "AUSTRALIA" in raw or "AU" in raw:
        return "AUSTRALIA"
    if "INDIA" in raw or "IN" in raw:
        return "INDIA"
    if "UAE" in raw or "DUBAI" in raw:
        return "UAE"
    if "JAPAN" in raw or "JP" in raw:
        return "JAPAN"
    if "UK" in raw or "UNITED KINGDOM" in raw:
        return "UK"
    return "CHINA"


def to_daily(records):
    rows = []
    for record in records:
        try:
            timestamp = pd.to_datetime(record.get("timestamp"), errors="coerce")
            energy = float(record.get("energy_kwh", 0) or 0)
            cost = float(record.get("cost", 0) or 0)
        except Exception:
            continue
        if pd.isna(timestamp) or energy < 0:
            continue
        country = infer_country(record)
        profile = COUNTRY_SOLAR_PROFILES.get(country, COUNTRY_SOLAR_PROFILES["CHINA"])
        temp = extract_float(record, "temperature") or extract_float(record, "avg_module_temp_c", r"moduleTemp=([0-9.]+)C")
        irradiance = extract_float(record, "irradiance") or extract_float(record, "avg_irradiance_wm2", r"irradiance=([0-9.]+)W/m2")
        rows.append({
            "date": timestamp.date(),
            "energy_kwh": energy,
            "cost": cost,
            "temperature": temp,
            "humidity": extract_float(record, "humidity"),
            "irradiance": irradiance,
            "cloud_cover": extract_float(record, "cloud_cover"),
            "peak_power_w": extract_float(record, "peak_power_w", r"peak=([0-9.]+)W"),
            "sample_count": extract_float(record, "samples", r"samples=([0-9.]+)") or 1,
            "country_solar_factor": profile["solar_factor"],
            "country_temp_factor": profile["temp_factor"],
            "latitude_abs": extract_float(record, "latitude_abs") or abs(extract_float(record, "latitude") or profile["latitude_abs"]),
        })
    if not rows:
        return pd.DataFrame(columns=["date", "energy_kwh", "cost"])

    frame = pd.DataFrame(rows)
    daily = frame.groupby("date", as_index=False).agg({
        "energy_kwh": "sum",
        "cost": "sum",
        "temperature": "mean",
        "humidity": "mean",
        "irradiance": "mean",
        "cloud_cover": "mean",
        "peak_power_w": "max",
        "sample_count": "sum",
        "country_solar_factor": "mean",
        "country_temp_factor": "mean",
        "latitude_abs": "mean",
    })
    daily["date"] = pd.to_datetime(daily["date"])
    daily = daily.sort_values("date").reset_index(drop=True)
    full_index = pd.date_range(daily["date"].min(), daily["date"].max(), freq="D")
    daily = daily.set_index("date").reindex(full_index)
    daily.index.name = "date"
    daily["imputed_flag"] = daily["energy_kwh"].isna().astype(int)
    daily["missing_count"] = daily.isna().sum(axis=1)
    daily["energy_kwh"] = daily["energy_kwh"].interpolate(limit_direction="both").fillna(daily["energy_kwh"].median())
    daily["cost"] = daily["cost"].interpolate(limit_direction="both").fillna(0)
    for column in ["temperature", "humidity", "irradiance", "cloud_cover", "peak_power_w", "sample_count", "country_solar_factor", "country_temp_factor", "latitude_abs"]:
        if column not in daily:
            daily[column] = np.nan
        daily[column] = pd.to_numeric(daily[column], errors="coerce").interpolate(limit_direction="both").ffill().bfill().fillna(0)
    return daily.reset_index()


def mark_and_correct_outliers(daily):
    frame = daily.copy()
    y = frame["energy_kwh"].astype(float)
    q1, q3 = y.quantile(0.25), y.quantile(0.75)
    iqr = q3 - q1
    iqr_flag = ((y < q1 - 1.5 * iqr) | (y > q3 + 1.5 * iqr)) if iqr > 0 else pd.Series(False, index=frame.index)
    z = (y - y.mean()) / max(y.std(), 1e-9)
    z_flag = z.abs() > 3
    rolling_median = y.shift(1).rolling(7, min_periods=3).median().fillna(y.median())
    rolling_mad = (y - rolling_median).abs().rolling(7, min_periods=3).median().fillna((y - y.median()).abs().median())
    rolling_flag = (y - rolling_median).abs() > (rolling_mad * 4 + 1e-6)
    frame["outlier_flag"] = (iqr_flag | z_flag | rolling_flag).astype(int)
    low = y.quantile(0.02)
    high = y.quantile(0.98)
    corrected = y.clip(lower=low, upper=high)
    corrected = np.where(frame["outlier_flag"].eq(1), rolling_median, corrected)
    frame["energy_kwh_raw"] = y
    frame["energy_kwh"] = pd.Series(corrected, index=frame.index).clip(lower=0)
    return frame


def holiday_features(date):
    key = pd.to_datetime(date).strftime("%Y-%m-%d")
    holiday_dates = pd.to_datetime(list(CHINA_HOLIDAYS))
    delta_days = min([abs((pd.to_datetime(date) - h).days) for h in holiday_dates], default=999)
    return {
        "china_holiday": int(key in CHINA_HOLIDAYS),
        "makeup_workday": int(key in CHINA_MAKEUP_WORKDAYS),
        "holiday_near_1d": int(delta_days <= 1),
        "holiday_near_3d": int(delta_days <= 3),
    }


def add_features(daily):
    frame = mark_and_correct_outliers(daily)
    frame["date"] = pd.to_datetime(frame["date"])
    iso = frame["date"].dt.isocalendar()
    frame["day_of_week"] = frame["date"].dt.weekday
    frame["weekday"] = frame["day_of_week"]
    frame["is_weekend"] = frame["day_of_week"].isin([5, 6]).astype(int)
    frame["month"] = frame["date"].dt.month
    frame["quarter"] = frame["date"].dt.quarter
    frame["day_of_month"] = frame["date"].dt.day
    frame["day_of_year"] = frame["date"].dt.dayofyear
    frame["week_of_year"] = iso.week.astype(int)
    frame["day_of_year_sin"] = np.sin(2 * np.pi * frame["day_of_year"] / 365.25)
    frame["day_of_year_cos"] = np.cos(2 * np.pi * frame["day_of_year"] / 365.25)
    frame["week_sin"] = np.sin(2 * np.pi * frame["week_of_year"] / 52.18)
    frame["week_cos"] = np.cos(2 * np.pi * frame["week_of_year"] / 52.18)
    holiday = pd.DataFrame([holiday_features(date) for date in frame["date"]])
    frame = pd.concat([frame.reset_index(drop=True), holiday.reset_index(drop=True)], axis=1)

    weather_columns = ["temperature", "humidity", "irradiance", "cloud_cover", "peak_power_w", "sample_count", "country_solar_factor", "country_temp_factor", "latitude_abs"]
    for column in weather_columns:
        frame[column] = pd.to_numeric(frame.get(column, 0), errors="coerce")
        month_mean = frame.groupby("month")[column].transform("mean")
        rolling_mean = frame[column].shift(1).rolling(14, min_periods=1).mean()
        frame[column] = frame[column].fillna(month_mean).fillna(rolling_mean).ffill().bfill().fillna(0)

    frame["solar_weather_index"] = (
        frame["irradiance"].clip(lower=0) / 1000
        * frame["country_solar_factor"].replace(0, 1)
        * (1 - ((frame["temperature"] - 25).clip(lower=0) * 0.004))
        * (1 - frame["cloud_cover"].clip(lower=0, upper=100) / 180)
    ).clip(lower=0)
    frame["pv_potential_score"] = (
        frame["solar_weather_index"] * 0.72
        + frame["peak_power_w"].clip(lower=0) / max(frame["peak_power_w"].max(), 1) * 0.18
        + (1 - frame["latitude_abs"].clip(0, 65) / 90) * 0.1
    ).clip(lower=0)
    frame["data_quality_score"] = (
        100
        - frame["missing_count"].clip(0, 10) * 5
        - frame["imputed_flag"].clip(0, 1) * 12
        - frame["outlier_flag"].clip(0, 1) * 10
    ).clip(lower=0, upper=100)

    for lag in [1, 2, 3, 7, 14, 28, 30]:
        frame[f"lag_{lag}"] = frame["energy_kwh"].shift(lag)
    shifted = frame["energy_kwh"].shift(1)
    for window in [3, 7, 14, 30]:
        frame[f"rolling_mean_{window}"] = shifted.rolling(window, min_periods=max(2, window // 2)).mean()
    for window in [7, 14, 30]:
        frame[f"rolling_std_{window}"] = shifted.rolling(window, min_periods=max(2, window // 2)).std()
    frame["rolling_min_7"] = shifted.rolling(7, min_periods=3).min()
    frame["rolling_max_7"] = shifted.rolling(7, min_periods=3).max()
    frame["diff_1"] = frame["energy_kwh"].diff(1)
    frame["diff_7"] = frame["energy_kwh"].diff(7)
    frame["pct_change_1"] = frame["energy_kwh"].pct_change(1).replace([np.inf, -np.inf], np.nan)
    frame["pct_change_7"] = frame["energy_kwh"].pct_change(7).replace([np.inf, -np.inf], np.nan)
    return frame


FEATURES = [
    "lag_1", "lag_2", "lag_3", "lag_7", "lag_14", "lag_28", "lag_30",
    "rolling_mean_3", "rolling_mean_7", "rolling_mean_14", "rolling_mean_30",
    "rolling_std_7", "rolling_std_14", "rolling_std_30", "rolling_min_7", "rolling_max_7",
    "diff_1", "diff_7", "pct_change_1", "pct_change_7",
    "day_of_week", "is_weekend", "month", "quarter", "day_of_year", "week_of_year",
    "day_of_year_sin", "day_of_year_cos", "week_sin", "week_cos",
    "china_holiday", "makeup_workday", "holiday_near_1d", "holiday_near_3d",
    "temperature", "humidity", "irradiance", "cloud_cover", "solar_weather_index", "pv_potential_score",
    "missing_count", "outlier_flag", "sample_count", "data_quality_score",
    "country_solar_factor", "country_temp_factor", "latitude_abs",
]

SOLAR_FEATURES = ["irradiance", "temperature", "sample_count", "peak_power_w", "solar_weather_index", "pv_potential_score", "day_of_year_sin", "day_of_year_cos"]

FEATURE_LABELS_ZH = {
    "rolling_mean_7": "最近7天平均能耗",
    "rolling_mean_14": "最近14天平均能耗",
    "rolling_mean_30": "最近30天平均能耗",
    "temperature": "温度",
    "day_of_week": "星期周期",
    "is_weekend": "周末负荷",
    "irradiance": "光照强度",
    "peak_power_w": "历史峰值功率",
    "sample_count": "样本数量",
    "solar_weather_index": "光伏天气指数",
    "pv_potential_score": "光伏潜力评分",
    "lag_7": "上周同日能耗",
    "lag_1": "昨日能耗",
    "pct_change_7": "7天变化率",
    "diff_7": "周同比变化",
    "data_quality_score": "数据质量评分",
    "outlier_flag": "异常值标记",
    "missing_count": "缺失值数量",
    "china_holiday": "中国法定节假日",
    "holiday_near_3d": "节假日前后3天",
    "cloud_cover": "云量",
    "humidity": "湿度",
}

FEATURE_LABELS_EN = {
    "rolling_mean_7": "Recent 7-day average consumption",
    "rolling_mean_14": "Recent 14-day average consumption",
    "rolling_mean_30": "Recent 30-day average consumption",
    "temperature": "Temperature",
    "day_of_week": "Weekday cycle",
    "is_weekend": "Weekend load",
    "irradiance": "Solar irradiance",
    "peak_power_w": "Historical peak power",
    "sample_count": "Sample count",
    "solar_weather_index": "Solar weather index",
    "pv_potential_score": "PV potential score",
    "lag_7": "Same weekday last week",
    "lag_1": "Yesterday consumption",
    "pct_change_7": "7-day change rate",
    "diff_7": "Week-over-week delta",
    "data_quality_score": "Data quality score",
    "outlier_flag": "Outlier flag",
    "missing_count": "Missing value count",
    "china_holiday": "China public holiday",
    "holiday_near_3d": "Within 3 days of holiday",
    "cloud_cover": "Cloud cover",
    "humidity": "Humidity",
}


def feature_label(feature, language="zh"):
    labels = FEATURE_LABELS_ZH if language == "zh" else FEATURE_LABELS_EN
    return labels.get(feature, feature.replace("_", " "))


def make_training_set(daily):
    featured = add_features(daily)
    clean = featured.dropna(subset=FEATURES + ["energy_kwh"]).reset_index(drop=True)
    return clean


def metric_pack(actual, predicted):
    actual = np.asarray(actual, dtype=float)
    predicted = np.asarray(predicted, dtype=float)
    if len(actual) == 0:
        return {"mae": 0, "rmse": 0, "mape": 0, "smape": 0, "r2": 0}
    denom = np.maximum(np.abs(actual), 1e-6)
    mape = np.mean(np.abs(actual - predicted) / denom) * 100
    smape = np.mean(2 * np.abs(predicted - actual) / np.maximum(np.abs(actual) + np.abs(predicted), 1e-6)) * 100
    return {
        "mae": round_float(mean_absolute_error(actual, predicted), 3),
        "rmse": round_float(math.sqrt(mean_squared_error(actual, predicted)), 3),
        "mape": round_float(mape, 2),
        "smape": round_float(smape, 2),
        "r2": round_float(r2_score(actual, predicted), 4) if len(actual) > 1 else 0,
    }


def build_candidate_models(model_mode, n_rows):
    light_params = dict(n_estimators=260, learning_rate=0.035, max_depth=5, subsample=0.86, colsample_bytree=0.86, random_state=42)
    candidates = {}
    if model_mode != "basic" and n_rows >= 60:
        if LGBMRegressor is not None:
            candidates["lightgbm_v1"] = LGBMRegressor(**light_params, verbose=-1)
        if XGBRegressor is not None:
            candidates["xgboost_v1"] = XGBRegressor(**light_params, objective="reg:squarederror", n_jobs=-1)
        candidates["hist_gbdt_v1"] = HistGradientBoostingRegressor(max_iter=220, learning_rate=0.045, max_leaf_nodes=31, random_state=42)
    if model_mode != "advanced":
        candidates.update({
            "gradient_boosting_v1": GradientBoostingRegressor(n_estimators=150, learning_rate=0.045, max_depth=3, random_state=42),
            "random_forest_v1": RandomForestRegressor(n_estimators=180, max_depth=9, min_samples_leaf=2, random_state=42, n_jobs=-1),
            "extra_trees_v1": ExtraTreesRegressor(n_estimators=260, max_depth=8, min_samples_leaf=2, random_state=42, n_jobs=-1),
        })
    if not candidates:
        candidates["hist_gbdt_v1"] = HistGradientBoostingRegressor(max_iter=120, learning_rate=0.05, max_leaf_nodes=15, random_state=42)
    if n_rows < 60:
        return {"hist_gbdt_v1": HistGradientBoostingRegressor(max_iter=90, learning_rate=0.06, max_leaf_nodes=15, random_state=42)}
    return candidates


def fit_predict(model, x_train, y_train, x_valid):
    model.fit(x_train, y_train)
    return np.maximum(0, model.predict(x_valid))


def evaluate_candidates(training, model_mode):
    n = len(training)
    x = training[FEATURES].replace([np.inf, -np.inf], np.nan).fillna(0)
    y = training["energy_kwh"].astype(float)
    candidates = build_candidate_models(model_mode, n)
    train_end = max(30, int(n * 0.7))
    valid_end = max(train_end + 1, int(n * 0.85))
    valid_end = min(valid_end, n - 1)
    model_results = {}
    warnings_list = []

    for name, model in candidates.items():
        try:
            pred = fit_predict(model, x.iloc[:train_end], y.iloc[:train_end], x.iloc[train_end:valid_end])
            metrics = metric_pack(y.iloc[train_end:valid_end], pred)
            model_results[name] = {"name": name, "metrics": metrics, "model": model}
        except Exception as error:
            warnings_list.append(f"{name} skipped: {error}")

    folds = []
    min_train = max(30, min(int(n * 0.45), max(30, n - 14)))
    starts = np.linspace(min_train, max(min_train, n - 7), num=3, dtype=int)
    for fold_id, start in enumerate(sorted(set(starts)), start=1):
        end = min(n, start + max(5, min(14, n - start)))
        if end <= start:
            continue
        fold = {"fold": fold_id, "train_start": str(training.iloc[0]["date"].date()), "train_end": str(training.iloc[start - 1]["date"].date()), "test_start": str(training.iloc[start]["date"].date()), "test_end": str(training.iloc[end - 1]["date"].date()), "models": []}
        for name, _ in candidates.items():
            try:
                model = build_candidate_models("basic" if name not in candidates else model_mode, n).get(name) or build_candidate_models("auto", n).get(name)
                if model is None:
                    continue
                pred = fit_predict(model, x.iloc[:start], y.iloc[:start], x.iloc[start:end])
                fold["models"].append({"model": name, **metric_pack(y.iloc[start:end], pred)})
            except Exception:
                continue
        folds.append(fold)

    if not model_results:
        raise RuntimeError("No ML model candidate could be trained.")
    best_name = sorted(model_results.values(), key=lambda item: item["metrics"]["smape"])[0]["name"]
    comparison = [{"model": name, **result["metrics"]} for name, result in sorted(model_results.items(), key=lambda item: item[1]["metrics"]["smape"])]
    return best_name, comparison, folds, warnings_list


def statistical_validation_metrics(training):
    n = len(training)
    train_end = max(30, int(n * 0.7))
    valid_end = max(train_end + 1, int(n * 0.85))
    valid_end = min(valid_end, n)
    predictions = []
    actual = []
    rolling = training.iloc[:train_end].copy()
    for index in range(train_end, valid_end):
        pred = statistical_point(rolling)
        predictions.append(pred)
        actual.append(float(training.iloc[index]["energy_kwh"]))
        rolling = pd.concat([rolling, training.iloc[[index]]], ignore_index=True)
    return metric_pack(actual, predictions)


def train_final_models(training, model_mode, comparison):
    x = training[FEATURES].replace([np.inf, -np.inf], np.nan).fillna(0)
    y = training["energy_kwh"].astype(float)
    candidates = build_candidate_models(model_mode, len(training))
    trained = {}
    for item in comparison:
        name = item["model"]
        if name not in candidates:
            continue
        try:
            candidates[name].fit(x, y)
            trained[name] = candidates[name]
        except Exception:
            continue
    return trained


def weighted_ensemble(predictions, comparison):
    weights = {}
    for item in comparison:
        smape = max(float(item.get("smape") or 100), 1)
        weights[item["model"]] = 1 / smape
    total = sum(weights.get(name, 0) for name in predictions) or 1
    return sum(predictions[name] * weights.get(name, 0) / total for name in predictions), {name: round_float(weights.get(name, 0) / total, 4) for name in predictions}


def estimate_environment(history, next_date):
    prepared = history.copy()
    prepared["month"] = pd.to_datetime(prepared["date"]).dt.month
    month = pd.to_datetime(next_date).month
    same_month = prepared[prepared["month"] == month]
    recent = prepared.tail(30)
    estimate = {}
    for column in ["temperature", "humidity", "irradiance", "cloud_cover", "peak_power_w", "sample_count", "country_solar_factor", "country_temp_factor", "latitude_abs"]:
        series = same_month[column] if column in same_month else pd.Series(dtype=float)
        if series.dropna().empty and column in recent:
            series = recent[column]
        value = pd.to_numeric(series, errors="coerce").dropna().mean() if not series.empty else np.nan
        if pd.isna(value) or not math.isfinite(float(value)):
            fallback = pd.to_numeric(prepared[column], errors="coerce").dropna().tail(30).mean() if column in prepared else 0
            value = fallback if not pd.isna(fallback) and math.isfinite(float(fallback)) else 0
        estimate[column] = float(value or 0)
    return estimate


def physical_solar_baseline(history):
    recent = history.tail(45).copy()
    denominator = (recent["irradiance"].clip(lower=0) * recent["sample_count"].clip(lower=1)).replace(0, np.nan)
    ratios = (recent["energy_kwh"] / denominator).replace([np.inf, -np.inf], np.nan).dropna()
    return float(ratios.median()) if not ratios.empty else 0.00025


def statistical_point(history):
    y = history["energy_kwh"].astype(float)
    if len(y) == 0:
        return 0
    recent = y.tail(7).mean()
    previous = y.tail(14).head(7).mean() if len(y) >= 14 else recent
    trend = np.clip((recent - previous) / 7, -max(y.mean(), 1) * 0.06, max(y.mean(), 1) * 0.06)
    weekday = pd.to_datetime(history.iloc[-1]["date"]).weekday()
    same_weekday = history[pd.to_datetime(history["date"]).dt.weekday == weekday]["energy_kwh"].tail(4).mean()
    return max(0, 0.5 * recent + 0.3 * (same_weekday if math.isfinite(same_weekday) else recent) + 0.2 * (y.iloc[-1] + trend))


def make_forecast(daily, trained, comparison, best_name, horizon):
    total_energy = daily["energy_kwh"].sum()
    total_cost = daily["cost"].sum()
    cost_per_kwh = total_cost / total_energy if total_energy > 0 and total_cost > 0 else 0.65
    best_metrics = next((item for item in comparison if item["model"] == best_name), comparison[0])
    error_ratio = max(best_metrics.get("smape", 25) / 100, 0.08)
    rolling_history = daily.copy()
    points = []
    p10, p50, p90 = [], [], []
    for index in range(horizon):
        next_date = pd.to_datetime(rolling_history.iloc[-1]["date"]) + timedelta(days=1)
        environment = estimate_environment(rolling_history, next_date)
        placeholder = pd.concat([rolling_history, pd.DataFrame([{"date": next_date, "energy_kwh": np.nan, "cost": 0, "imputed_flag": 0, "missing_count": 0, **environment}])], ignore_index=True)
        row = add_features(placeholder).tail(1)[FEATURES].replace([np.inf, -np.inf], np.nan).fillna(0)
        model_predictions = {}
        for name, model in trained.items():
            try:
                model_predictions[name] = max(0, float(model.predict(row)[0]))
            except Exception:
                pass
        stat_pred = statistical_point(rolling_history)
        if model_predictions:
            ensemble, weights = weighted_ensemble(model_predictions, comparison)
            best_pred = model_predictions.get(best_name, ensemble)
            ml_pred = ensemble
        else:
            ensemble, weights, best_pred, ml_pred = stat_pred, {}, stat_pred, stat_pred
        phys = environment.get("irradiance", 0) * max(environment.get("sample_count", 1), 1) * physical_solar_baseline(rolling_history)
        if environment.get("irradiance", 0) > 1:
            ensemble = ensemble * 0.88 + phys * 0.12
        final = max(0, ensemble)
        band = final * min(max(error_ratio * (1.05 + index * 0.04), 0.08), 0.55)
        lower, upper = max(0, final - band), final + band
        point = {
            "date": str(next_date.date()),
            "energy_kwh": round_float(final, 2),
            "cost": round_float(final * cost_per_kwh, 2),
            "best_model_prediction": round_float(best_pred, 2),
            "ensemble_prediction": round_float(ensemble, 2),
            "statistical_prediction": round_float(stat_pred, 2),
            "ml_prediction": round_float(ml_pred, 2),
            "p10": round_float(lower, 2),
            "p50": round_float(final, 2),
            "p90": round_float(upper, 2),
            "lower_bound": round_float(lower, 2),
            "upper_bound": round_float(upper, 2),
            "lower_energy_kwh": round_float(lower, 2),
            "upper_energy_kwh": round_float(upper, 2),
            "model_blend": {k: round_float(v, 2) for k, v in model_predictions.items()},
            "ensemble_weights": weights,
            "risk": "high" if upper > daily["energy_kwh"].tail(30).mean() * 1.35 else ("medium" if final > daily["energy_kwh"].tail(30).mean() * 1.18 else "low"),
        }
        points.append(point)
        p10.append(point["p10"])
        p50.append(point["p50"])
        p90.append(point["p90"])
        rolling_history = pd.concat([rolling_history, pd.DataFrame([{**environment, "date": next_date, "energy_kwh": final, "cost": final * cost_per_kwh, "imputed_flag": 0, "missing_count": 0}])], ignore_index=True)
    return points, {"p10": p10, "p50": p50, "p90": p90}


def feature_importance(trained, best_name):
    model = trained.get(best_name) or next(iter(trained.values()), None)
    if model is None:
        return []
    values = getattr(model, "feature_importances_", None)
    if values is None:
        return []
    return sorted([
        {
            "feature": feature,
            "label": feature_label(feature, "zh"),
            "label_en": feature_label(feature, "en"),
            "importance": round_float(value, 4),
        }
        for feature, value in zip(FEATURES, values)
    ], key=lambda item: item["importance"], reverse=True)[:10]


def confidence_reasons(daily, training, confidence_score):
    reasons = []
    missing_rate = float(daily.get("imputed_flag", pd.Series([0])).mean())
    outlier_rate = float(add_features(daily)["outlier_flag"].mean()) if len(daily) else 0
    volatility = float(daily["energy_kwh"].tail(30).std() / max(daily["energy_kwh"].tail(30).mean(), 1)) if len(daily) > 3 else 0
    weather_cols = ["temperature", "irradiance", "humidity", "cloud_cover"]
    weather_missing = sum(1 for col in weather_cols if col not in daily or float(pd.to_numeric(daily[col], errors="coerce").fillna(0).abs().sum()) == 0)
    if len(daily) < 90:
        reasons.append("历史数据少于90天，模型对季节性和节假日规律的判断仍偏保守。")
    if missing_rate > 0.08:
        reasons.append("历史日期存在较多缺失，系统已自动补齐并降低置信度。")
    if outlier_rate > 0.08:
        reasons.append("近期存在明显异常波动，系统已标记异常并做稳健修正。")
    if volatility > 0.32:
        reasons.append("最近30天能耗波动较大，预测区间自动放宽。")
    if weather_missing >= 2:
        reasons.append("天气/光伏字段不完整，光照、温度和云量影响只能用历史均值估计。")
    if confidence_score >= 75 and not reasons:
        reasons.append("数据连续性、波动水平和回测误差均较稳定，本次预测置信度较高。")
    return reasons


def build_natural_explanation(importances, daily, points, confidence_score):
    top_labels = [item.get("label") or item.get("feature") for item in importances[:4]]
    recent_7 = daily["energy_kwh"].tail(7).mean() if len(daily) >= 7 else daily["energy_kwh"].mean()
    previous_7 = daily["energy_kwh"].tail(14).head(7).mean() if len(daily) >= 14 else recent_7
    direction = "上升" if recent_7 > previous_7 * 1.03 else ("下降" if recent_7 < previous_7 * 0.97 else "保持稳定")
    future_avg = np.mean([item["energy_kwh"] for item in points]) if points else recent_7
    future_direction = "上升" if future_avg > recent_7 * 1.03 else ("下降" if future_avg < recent_7 * 0.97 else "保持接近")
    if top_labels:
        factor_text = "、".join(top_labels)
    else:
        factor_text = "最近能耗趋势、星期周期和历史波动"
    confidence_text = "置信度较高" if confidence_score >= 75 else ("置信度中等" if confidence_score >= 55 else "置信度偏低")
    return f"本次预测主要受{factor_text}影响。最近7天能耗相对上一周期{direction}，模型判断未来能耗将{future_direction}；当前{confidence_text}，预测区间已根据历史误差和近期波动自动调整。"


def historical_series(daily, limit=30):
    return [
        {
            "date": str(pd.to_datetime(row["date"]).date()),
            "actual_energy_kwh": round_float(row["energy_kwh"], 2),
            "imputed": bool(row.get("imputed_flag", 0)),
            "outlier": bool(row.get("outlier_flag", 0)),
        }
        for _, row in add_features(daily).tail(limit).iterrows()
    ]


def main():
    try:
        payload = read_payload()
        records = payload.get("records") or []
        horizon = int(payload.get("horizon") or 14)
        model_mode = str(payload.get("model_mode") or payload.get("model") or "auto").lower()
        if model_mode not in {"auto", "advanced", "basic"}:
            model_mode = "auto"
        daily = to_daily(records)
        if len(daily) < 45:
            print(json.dumps({
                "ok": False,
                "reason": "not_enough_daily_points",
                "message": "At least 45 valid daily points are recommended for ML training.",
                "daily_points": int(len(daily)),
                "warnings": ["Current data is too short for reliable ML. Use statistical fallback."]
            }, ensure_ascii=False))
            return
        training = make_training_set(daily)
        if len(training) < 30:
            print(json.dumps({
                "ok": False,
                "reason": "not_enough_training_rows",
                "message": "Feature engineering did not produce enough training rows.",
                "daily_points": int(len(daily)),
                "training_rows": int(len(training)),
                "warnings": ["Use statistical fallback until more history is imported."]
            }, ensure_ascii=False))
            return
        best_name, comparison, folds, warnings_list = evaluate_candidates(training, model_mode)
        stat_metrics = statistical_validation_metrics(training)
        best_metrics_for_gate = next((item for item in comparison if item["model"] == best_name), comparison[0])
        if model_mode == "auto" and stat_metrics.get("smape", 999) + 0.5 < best_metrics_for_gate.get("smape", 999):
            print(json.dumps({
                "ok": False,
                "reason": "statistical_outperformed_ml",
                "message": "Statistical fallback had lower validation sMAPE than ML candidates.",
                "daily_points": int(len(daily)),
                "training_rows": int(len(training)),
                "ml_best_model": best_name,
                "ml_accuracy": best_metrics_for_gate,
                "statistical_accuracy": stat_metrics,
                "warnings": ["ML candidates did not outperform the robust statistical fallback."]
            }, ensure_ascii=False))
            return
        trained = train_final_models(training, model_mode, comparison)
        points, interval = make_forecast(daily, trained, comparison, best_name, min(max(horizon, 1), 30))
        best_metrics = next((item for item in comparison if item["model"] == best_name), comparison[0])
        quality_penalty = float(daily.get("imputed_flag", pd.Series([0])).mean()) * 18 + float(add_features(daily)["outlier_flag"].mean()) * 14
        volatility = float(daily["energy_kwh"].tail(30).std() / max(daily["energy_kwh"].tail(30).mean(), 1)) if len(daily) > 3 else 0.3
        confidence_score = max(0, min(100, 100 - best_metrics["smape"] * 1.25 - quality_penalty - volatility * 18 + min(len(daily), 180) / 18))
        risk_level = "high" if confidence_score < 45 or any(item["risk"] == "high" for item in points) else ("medium" if confidence_score < 70 or any(item["risk"] == "medium" for item in points) else "low")
        method = "ensemble_v2"
        projected_energy = sum(item["energy_kwh"] for item in points)
        projected_cost = sum(item["cost"] for item in points)
        importances = feature_importance(trained, best_name)
        reasons = confidence_reasons(daily, training, confidence_score)
        explanation = build_natural_explanation(importances, daily, points, confidence_score)
        history = historical_series(daily)
        print(json.dumps({
            "ok": True,
            "method": method,
            "model": method,
            "bestModel": best_name,
            "best_model": best_name,
            "generated_at": pd.Timestamp.utcnow().isoformat(),
            "confidence": "high" if confidence_score >= 75 else ("medium" if confidence_score >= 55 else "low"),
            "confidenceScore": round_float(confidence_score, 1),
            "daily_points": int(len(daily)),
            "training_rows": int(len(training)),
            "forecast": points,
            "projected_energy_kwh": round_float(projected_energy, 2),
            "projected_cost": round_float(projected_cost, 2),
            "risk_level": risk_level,
            "riskLevel": risk_level,
            "accuracy_score": round_float(max(0, 100 - best_metrics["smape"]), 2),
            "accuracy": {k: best_metrics[k] for k in ["mae", "rmse", "mape", "smape", "r2"]},
            "backtest": {
                "tested_points": sum(len(fold.get("models", [])) for fold in folds),
                "mape": best_metrics["mape"],
                "smape": best_metrics["smape"],
                "folds": folds,
                "best_model": best_name,
                "model_comparison": comparison,
            },
            "predictionInterval": interval,
            "featureImportance": importances,
            "feature_importance": importances,
            "topFactors": importances,
            "lowConfidenceReasons": reasons,
            "explanation": explanation,
            "explanations": {
                "summary": explanation,
                "topFactors": importances,
                "lowConfidenceReasons": reasons,
                "confidenceReason": reasons[0] if reasons else ""
            },
            "historicalSeries": history,
            "warnings": warnings_list,
            "diagnostics": {
                "model_mode": model_mode,
                "optional_dependencies": {"lightgbm": LGBMRegressor is not None, "xgboost": XGBRegressor is not None},
                "model_family": ["LightGBMRegressor", "XGBRegressor", "HistGradientBoostingRegressor", "GradientBoostingRegressor", "RandomForestRegressor", "ExtraTreesRegressor"],
                "features": FEATURES,
                "note": "V4 uses time-series validation, rolling backtest, optional advanced tree models, data quality flags, holiday/weather/PV features, inverse-sMAPE ensemble weighting, and confidence intervals."
            }
        }, ensure_ascii=False))
    except Exception as error:
        print(json.dumps({"ok": False, "reason": "ml_unhandled_error", "message": str(error), "warnings": ["Use statistical fallback."]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
