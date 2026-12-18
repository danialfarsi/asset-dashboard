import axios from 'axios';

export const economicValuationTool = {
  name: 'get_asset_economic_valuation',

  description:
    'Get the actual monetary economic valuation of an intangible asset. ' +
    'Use for financial value, monetary value, valuation amount, ' +
    'ارزش اقتصادی، ارزش ریالی، مبلغ ارزش‌گذاری. ' +
    'Not for qualitative assessment scores.',

  inputSchema: {
    type: 'object',
    properties: {
      asset_id: {
        type: 'integer',
        minimum: 1,
        description: 'Exact screened asset identifier',
      },
    },
    required: ['asset_id'],
    additionalProperties: false,
  },
};

export async function getEconomicValuation(
  assetId,
  authorization,
  apiOrigin
) {
  if (!Number.isSafeInteger(assetId) || assetId <= 0) {
    throw new Error('Invalid asset identifier');
  }

  const client = axios.create({
    baseURL: `${apiOrigin}/api/intangible/`,
    headers: {
      Authorization: authorization,
      Accept: 'application/json',
    },
    timeout: 15000,
    maxRedirects: 0,
    maxContentLength: 5 * 1024 * 1024,
  });


  client.interceptors.response.use(
    response => {
      const data = response.data;

      const items = Array.isArray(data)
        ? data
        : Array.isArray(data?.results)
          ? data.results
          : [];

      console.log('[VALUATION API]', {
        endpoint: response.config.url,
        status: response.status,
        count: items.length,
        first_record_keys: Object.keys(items[0] || {}),
        has_next: Boolean(data?.next),
      });

      return response;
    },

    error => {
      console.error('[VALUATION API ERROR]', {
        endpoint: error.config?.url,
        status: error.response?.status,
        code: error.code,
      });

      return Promise.reject(error);
    }
  );

  const rows = data => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    throw new Error('Unexpected list response');
  };

  const relationId = value =>
    typeof value === 'object' && value !== null
      ? value.id
      : value;

  const matchesId = (value, expected) =>
    value !== null &&
    value !== undefined &&
    String(relationId(value)) === String(expected);

  const assetResponse = await client.get(
    `screened-assets/${assetId}/`
  );

  const asset = assetResponse.data;

  if (!matchesId(asset.id, assetId)) {
    throw new Error('Asset identity mismatch');
  }

  const assetInfo = {
    id: asset.id,
    asset_name: asset.asset_name,
    asset_uid: asset.asset_uid,
    organization_name: asset.organization_name,
    department_name: asset.department_name,
  };

  const caseResponse = await client.get(
    'valuation-cases/',
    { params: { asset: assetId } }
  );

  const cases = rows(caseResponse.data);

  if (cases.some(c => !matchesId(c.asset, assetId))) {
    throw new Error('Valuation case identity mismatch');
  }

  if (caseResponse.data?.next) {
    return {
      status: 'multiple_cases',
      asset: assetInfo,
      message: 'Additional valuation cases exist.',
    };
  }

  if (!cases.length) {
    return {
      status: 'no_valuation_case',
      asset: assetInfo,
    };
  }


  // Deterministic valuation case selection

  const normalizeStatus = value =>
    String(value ?? '').trim().toLowerCase();

  const getStatus = c =>
    normalizeStatus(c.case_status || c.status);

  const registered = cases.filter(
    c => getStatus(c) === 'registered'
  );

  const completed = cases.filter(
    c => getStatus(c) === 'completed'
  );

  const candidates = registered.length > 0
    ? registered
    : completed;

  const caseOptions = cases.map(c => ({
    id: c.id,
    method_id: c.method_id ?? null,
    status: c.case_status ?? c.status ?? null,
  }));

  if (candidates.length === 0) {
    return {
      status: 'no_finalized_case',
      asset: assetInfo,
      cases: caseOptions,
    };
  }

  if (candidates.length > 1) {
    return {
      status: 'multiple_cases',
      asset: assetInfo,
      cases: caseOptions,
    };
  }

  const valuationCase = candidates[0];

  console.log('[ECONOMIC VALUATION]', {
    asset_id: assetId,
    selected_case_id: valuationCase.id,
    selected_status: getStatus(valuationCase),
    available_cases: cases.length,
  });

  const caseId = valuationCase.id;

  if (!Number.isSafeInteger(caseId) || caseId <= 0) {
    throw new Error('Invalid valuation case identifier');
  }

  const endpoints = [
    'valuation-step3/',
    'valuation-step4/',
    'sensitivity/',
    'valuation-qc/',
  ];

  const responses = await Promise.allSettled(
    endpoints.map(endpoint =>
      client.get(endpoint, {
        params: { valuation_case: caseId },
      })
    )
  );

  const warnings = [];

  function extract(index) {
    const result = responses[index];
    const endpoint = endpoints[index];

    if (result.status !== 'fulfilled') {
      const status = result.reason?.response?.status;

      if (status === 401 || status === 403) {
        throw result.reason;
      }

      warnings.push({
        endpoint,
        reason: 'unavailable',
      });

      return null;
    }

    const payload = result.value.data;
    const items = rows(payload);

    // Never use records belonging to another case.
    const matched = items.filter(item =>
      matchesId(item.valuation_case, caseId)
    );

    const excluded = items.length - matched.length;

    console.log('[VALUATION FILTER]', {
      endpoint,
      expected_case_id: caseId,
      received: items.length,
      matched: matched.length,
      excluded,
    });

    if (excluded > 0) {
      warnings.push({
        endpoint,
        reason: 'unrelated_records_excluded',
        count: excluded,
      });
    }

    // Do not select from incomplete paginated results.
    if (payload?.next) {
      warnings.push({
        endpoint,
        reason: 'incomplete_pagination',
      });

      return null;
    }

    if (matched.length > 1) {
      warnings.push({
        endpoint,
        reason: 'multiple_matching_records',
      });

      return null;
    }

    if (matched.length === 0 && items.length > 0) {
      warnings.push({
        endpoint,
        reason: 'no_matching_record',
      });
    }

    return matched[0] ?? null;
  }

  const step3 = extract(0);
  const step4 = extract(1);
  const sensitivity = extract(2);
  const qc = extract(3);

  const calculated =
    step4?.step4_status === 'CALCULATED';

  const hasValue =
    step4?.final_value !== null &&
    step4?.final_value !== undefined;

  const step3Time = Date.parse(step3?.updated_at ?? '');
  const step4Time = Date.parse(step4?.updated_at ?? '');

  const freshness =
    Number.isFinite(step3Time) &&
    Number.isFinite(step4Time)
      ? step3Time > step4Time
        ? 'possibly_outdated'
        : 'no_newer_input_detected'
      : 'unknown';

  return {
    status: calculated && hasValue
      ? 'calculated'
      : 'not_calculated',

    asset: assetInfo,

    valuation_case: {
      id: caseId,
      method_id: valuationCase.method_id ?? null,
      status: valuationCase.case_status ??
        valuationCase.status ?? null,
      certificate_no: valuationCase.certificate_no ?? null,
      effective_date: valuationCase.effective_date ?? null,
      next_revaluation_date:
        valuationCase.next_revaluation_date ?? null,
    },

    financial_result: {
      final_value: calculated
        ? step4?.final_value ?? null
        : null,

      token_value: calculated
        ? step4?.token_value ?? null
        : null,

      currency: step4?.currency ??
        valuationCase.currency ?? null,

      method_id: step4?.method_id ??
        valuationCase.method_id ?? null,

      confidence_level: step4?.confidence_level ?? null,

      qc_score: qc?.completeness_score ??
        step4?.qc_score ?? null,

      calculation_status: step4?.step4_status ?? null,

      calculation_details:
        step4?.calculation_details ?? null,

      updated_at: step4?.updated_at ?? null,

      freshness,
    },

    sensitivity: sensitivity ? {
      min_value: sensitivity.min_value ?? null,
      max_value: sensitivity.max_value ?? null,
      confidence_level: sensitivity.confidence_level ?? null,
      sensitivity_rating: sensitivity.sensitivity_rating ?? null,
    } : null,

    method_inputs: step3?.method_inputs ?? null,

    warnings,
  };
}
