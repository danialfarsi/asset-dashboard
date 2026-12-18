import api from '@/lib/api';

import type {
  OrganizationalPerson,
  AvailableAccount,
  CreatePersonPayload,
  PersonPage,
} from '@/types/viam/person';

const BASE = '/intangible/viam/persons/';

export const personService = {

  async list(search = '', page = 1, signal?: AbortSignal) {
    const response = await api.get<PersonPage<OrganizationalPerson>>(
      BASE,
      {
        params: {
          active: 'true',
          search,
          page,
          page_size: 20,
        },
        signal,
      }
    );

    return response.data;
  },

  async retrieve(id: number, signal?: AbortSignal) {
    const response = await api.get<OrganizationalPerson>(
      `${BASE}${id}/`,
      { signal }
    );

    return response.data;
  },

  async availableAccounts(
    search = '',
    page = 1,
    signal?: AbortSignal
  ) {
    const response = await api.get<PersonPage<AvailableAccount>>(
      `${BASE}available_accounts/`,
      {
        params: { search, page, page_size: 20 },
        signal,
      }
    );

    return response.data;
  },

  async create(payload: CreatePersonPayload) {
    const response = await api.post<OrganizationalPerson>(
      BASE,
      payload
    );

    return response.data;
  },
};
