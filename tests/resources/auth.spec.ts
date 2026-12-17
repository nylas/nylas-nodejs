import APIClient from '../../src/apiClient';
import { Auth } from '../../src/resources/auth';
import {
  CodeExchangeRequest,
  TokenExchangeRequest,
} from '../../src/models/auth';
jest.mock('uuid', () => ({ v4: (): string => 'nylas' }));

describe('Auth', () => {
  let apiClient: APIClient;
  let auth: Auth;

  beforeAll(() => {
    apiClient = new APIClient({
      apiKey: 'apiKey',
      apiUri: 'https://test.api.nylas.com',
      timeout: 30,
      headers: {},
    });

    auth = new Auth(apiClient);
    jest.spyOn(APIClient.prototype, 'request').mockResolvedValue({});
  });

  describe('Exchanging tokens', () => {
    describe('exchangeCodeForToken', () => {
      it('should call apiClient.request with the correct params', async () => {
        const payload: CodeExchangeRequest = {
          clientId: 'clientId',
          clientSecret: 'clientSecret',
          redirectUri: 'https://redirect.uri/path',
          code: 'code',
        };
        await auth.exchangeCodeForToken(payload);

        expect(apiClient.request).toHaveBeenCalledWith({
          method: 'POST',
          path: '/v3/connect/token',
          body: {
            clientId: 'clientId',
            clientSecret: 'clientSecret',
            redirectUri: 'https://redirect.uri/path',
            code: 'code',
            grantType: 'authorization_code',
          },
        });
      });

      it('should not include clientSecret in body when not provided', async () => {
        const payload: CodeExchangeRequest = {
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          code: 'code',
        };
        await auth.exchangeCodeForToken(payload);

        expect(apiClient.request).toHaveBeenCalledWith({
          method: 'POST',
          path: '/v3/connect/token',
          body: {
            clientId: 'clientId',
            redirectUri: 'https://redirect.uri/path',
            code: 'code',
            grantType: 'authorization_code',
          },
        });
      });

      it('should set codeVerifier', async () => {
        const payload: CodeExchangeRequest = {
          clientId: 'clientId',
          clientSecret: 'clientSecret',
          redirectUri: 'https://redirect.uri/path',
          code: 'code',
          codeVerifier: 'codeVerifier',
        };
        await auth.exchangeCodeForToken(payload);

        expect(apiClient.request).toHaveBeenCalledWith({
          method: 'POST',
          path: '/v3/connect/token',
          body: {
            clientId: 'clientId',
            clientSecret: 'clientSecret',
            redirectUri: 'https://redirect.uri/path',
            code: 'code',
            grantType: 'authorization_code',
            codeVerifier: 'codeVerifier',
          },
        });
      });
    });

    describe('refreshAccessToken', () => {
      it('should call apiClient.request with the correct params', async () => {
        const payload: TokenExchangeRequest = {
          clientId: 'clientId',
          clientSecret: 'clientSecret',
          redirectUri: 'https://redirect.uri/path',
          refreshToken: 'refreshToken',
        };
        await auth.refreshAccessToken(payload);

        expect(apiClient.request).toHaveBeenCalledWith({
          method: 'POST',
          path: '/v3/connect/token',
          body: {
            clientId: 'clientId',
            clientSecret: 'clientSecret',
            redirectUri: 'https://redirect.uri/path',
            refreshToken: 'refreshToken',
            grantType: 'refresh_token',
          },
        });
      });

      it('should not include clientSecret in body when not provided', async () => {
        const payload: TokenExchangeRequest = {
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          refreshToken: 'refreshToken',
        };
        await auth.refreshAccessToken(payload);

        expect(apiClient.request).toHaveBeenCalledWith({
          method: 'POST',
          path: '/v3/connect/token',
          body: {
            clientId: 'clientId',
            redirectUri: 'https://redirect.uri/path',
            refreshToken: 'refreshToken',
            grantType: 'refresh_token',
          },
        });
      });
    });
  });
  describe('customAuthentication', () => {
    it('should call apiClient.request with the correct params', async () => {
      await auth.customAuthentication({
        requestBody: {
          provider: 'google',
          settings: {
            test_setting: 'abc123',
          },
          scope: ['calendar'],
          state: 'state123',
        },
        overrides: {
          apiUri: 'https://test.api.nylas.com',
          headers: { override: 'bar' },
        },
      });

      expect(apiClient.request).toHaveBeenCalledWith({
        method: 'POST',
        path: '/v3/connect/custom',
        body: {
          provider: 'google',
          settings: {
            test_setting: 'abc123',
          },
          scope: ['calendar'],
          state: 'state123',
        },
        overrides: {
          apiUri: 'https://test.api.nylas.com',
          headers: { override: 'bar' },
        },
      });
    });

    it('should support credentialId in settings for multi-credential authentication', async () => {
      await auth.customAuthentication({
        requestBody: {
          provider: 'google',
          settings: {
            test_setting: 'abc123',
            credentialId: 'custom-auth-cred-id',
          },
          scope: ['calendar'],
          state: 'state123',
        },
      });

      expect(apiClient.request).toHaveBeenCalledWith({
        method: 'POST',
        path: '/v3/connect/custom',
        body: {
          provider: 'google',
          settings: {
            test_setting: 'abc123',
            credentialId: 'custom-auth-cred-id',
          },
          scope: ['calendar'],
          state: 'state123',
        },
      });
    });
  });
  describe('URL building', () => {
    describe('urlForAuthentication', () => {
      it('should let hosted authentication choose the provider when omitted', () => {
        const url = new URL(
          auth.urlForOAuth2({
            clientId: 'clientId',
            redirectUri: 'https://redirect.uri/path',
          })
        );

        expect(url.searchParams.has('provider')).toBe(false);
        expect(url.searchParams.get('access_type')).toBe('online');
        expect(url.searchParams.get('redirect_uri')).toBe(
          'https://redirect.uri/path'
        );
      });

      it('should build the correct url', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          scope: ['calendar'],
          provider: 'google',
          includeGrantScopes: true,
        });

        expect(url).toBe(
          'https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=google&include_grant_scopes=true&scope=calendar'
        );
      });

      it('should support zoom as a provider', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          scope: ['calendar'],
          provider: 'zoom',
          includeGrantScopes: true,
        });

        expect(url).toBe(
          'https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=zoom&include_grant_scopes=true&scope=calendar'
        );
      });

      it('should build the correct url if all the fields are set', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          scope: ['calendar'],
          provider: 'google',
          loginHint: 'loginHint',
          includeGrantScopes: true,
          prompt: 'prompt',
          state: 'state',
          accessType: 'online',
        });

        expect(url).toBe(
          'https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=google&login_hint=loginHint&include_grant_scopes=true&scope=calendar&prompt=prompt&state=state'
        );
      });

      it('should add options=smtp_required when smtpRequired is true', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          provider: 'imap',
          smtpRequired: true,
        });

        expect(url).toBe(
          'https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=imap&options=smtp_required'
        );
      });

      it('should not add options parameter when smtpRequired is not set', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          provider: 'imap',
        });

        expect(url).not.toContain('options=');
      });

      it('should join a provider array into a comma-separated list', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          provider: ['google', 'microsoft'],
        });

        expect(url).toBe(
          'https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=google%2Cmicrosoft'
        );
      });

      it('should add lock_provider=true when lockProvider is true', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          provider: ['google', 'icloud'],
          lockProvider: true,
        });

        expect(url).toBe(
          'https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=google%2Cicloud&lock_provider=true'
        );
      });

      it('should add lock_provider=false when lockProvider is false', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          provider: 'icloud',
          lockProvider: false,
        });

        expect(url).toContain('provider=icloud&lock_provider=false');
      });

      it('should not add lock_provider when lockProvider is not set', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          provider: 'icloud',
        });

        expect(url).not.toContain('lock_provider');
      });

      it('should add lock_provider to the PKCE URL', () => {
        const { url } = auth.urlForOAuth2PKCE({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          provider: ['google', 'microsoft'],
          lockProvider: true,
        });

        expect(url).toContain('provider=google%2Cmicrosoft&lock_provider=true');
      });

      it('should add credential_id when credentialId is provided', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          provider: 'google',
          credentialId: 'test-credential-id',
        });

        expect(url).toBe(
          'https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=google&credential_id=test-credential-id'
        );
      });

      it('should not add credential_id when credentialId is not provided', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          provider: 'google',
        });

        expect(url).not.toContain('credential_id');
      });

      it('should include credential_id with all other parameters', () => {
        const url = auth.urlForOAuth2({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          scope: ['calendar'],
          provider: 'google',
          loginHint: 'loginHint',
          includeGrantScopes: true,
          prompt: 'prompt',
          state: 'state',
          accessType: 'online',
          credentialId: 'multi-cred-id',
        });

        expect(url).toBe(
          'https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=google&login_hint=loginHint&include_grant_scopes=true&scope=calendar&prompt=prompt&state=state&credential_id=multi-cred-id'
        );
      });
    });

    describe('urlForAuthenticationPKCE', () => {
      it('should hash the secret and build the URL correctly', () => {
        const pkce = auth.urlForOAuth2PKCE({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          scope: ['calendar'],
          provider: 'google',
          includeGrantScopes: true,
        });
        const codeChallenge =
          'ZTk2YmY2Njg2YTNjMzUxMGU5ZTkyN2RiNzA2OWNiMWNiYTliOTliMDIyZjQ5NDgzYTZjZTMyNzA4MDllNjhhMg';

        expect(pkce).toEqual({
          secret: 'nylas',
          secretHash: codeChallenge,
          url: `https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=google&include_grant_scopes=true&scope=calendar&code_challenge_method=s256&code_challenge=${codeChallenge}`,
        });
      });

      it('should include credential_id in PKCE URL when provided', () => {
        const pkce = auth.urlForOAuth2PKCE({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          scope: ['calendar'],
          provider: 'google',
          includeGrantScopes: true,
          credentialId: 'pkce-credential-id',
        });
        const codeChallenge =
          'ZTk2YmY2Njg2YTNjMzUxMGU5ZTkyN2RiNzA2OWNiMWNiYTliOTliMDIyZjQ5NDgzYTZjZTMyNzA4MDllNjhhMg';

        expect(pkce).toEqual({
          secret: 'nylas',
          secretHash: codeChallenge,
          url: `https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=code&provider=google&include_grant_scopes=true&scope=calendar&credential_id=pkce-credential-id&code_challenge_method=s256&code_challenge=${codeChallenge}`,
        });
      });
    });

    describe('urlForAdminConsent', () => {
      it('should build the correct url', () => {
        const url = auth.urlForAdminConsent({
          clientId: 'clientId',
          redirectUri: 'https://redirect.uri/path',
          scope: ['calendar'],
          loginHint: 'loginHint',
          includeGrantScopes: true,
          prompt: 'prompt',
          state: 'state',
          credentialId: 'credentialId',
        });

        expect(url).toBe(
          'https://test.api.nylas.com/v3/connect/auth?client_id=clientId&redirect_uri=https%3A%2F%2Fredirect.uri%2Fpath&access_type=online&response_type=adminconsent&provider=microsoft&login_hint=loginHint&include_grant_scopes=true&scope=calendar&prompt=prompt&state=state&credential_id=credentialId'
        );
      });
    });
  });
  describe('Detect Provider', () => {
    it('should call apiClient.request with the correct params', async () => {
      await auth.detectProvider({
        email: 'email@example.com',
        allProviderTypes: true,
      });
    });
  });
  describe('revoke', () => {
    it('should call apiClient.request with the correct params', async () => {
      await auth.revoke('accessToken123');

      expect(apiClient.request).toHaveBeenCalledWith({
        method: 'POST',
        path: '/v3/connect/revoke',
        queryParams: {
          token: 'accessToken123',
        },
      });
    });

    it('should encode token in queryParams if needed (revoke)', async () => {
      await auth.revoke('access token/123');
      expect(apiClient.request).toHaveBeenCalledWith(
        expect.objectContaining({
          queryParams: expect.objectContaining({
            token: 'access token/123',
          }),
        })
      );
    });
    it('should not double encode already-encoded token in queryParams (revoke)', async () => {
      await auth.revoke('access%20token%2F123');
      expect(apiClient.request).toHaveBeenCalledWith(
        expect.objectContaining({
          queryParams: expect.objectContaining({
            token: 'access%20token%2F123',
          }),
        })
      );
    });
  });
  describe('token info', () => {
    describe('idTokenInfo', () => {
      it('should call getTokenInfo with the correct params', async () => {
        await auth.idTokenInfo('idToken123');

        expect(apiClient.request).toHaveBeenCalledWith({
          method: 'GET',
          path: '/v3/connect/tokeninfo',
          queryParams: {
            id_token: 'idToken123',
          },
        });
      });

      it('should encode id_token in queryParams if needed', async () => {
        await auth.idTokenInfo('id token/123');
        expect(apiClient.request).toHaveBeenCalledWith(
          expect.objectContaining({
            queryParams: expect.objectContaining({
              id_token: 'id token/123',
            }),
          })
        );
      });
      it('should not double encode already-encoded id_token in queryParams', async () => {
        await auth.idTokenInfo('id%20token%2F123');
        expect(apiClient.request).toHaveBeenCalledWith(
          expect.objectContaining({
            queryParams: expect.objectContaining({
              id_token: 'id%20token%2F123',
            }),
          })
        );
      });
    });

    describe('accessTokenInfo', () => {
      it('should call getTokenInfo with the correct params', async () => {
        await auth.accessTokenInfo('accessToken123');

        expect(apiClient.request).toHaveBeenCalledWith({
          method: 'GET',
          path: '/v3/connect/tokeninfo',
          queryParams: {
            access_token: 'accessToken123',
          },
        });
      });

      it('should encode access_token in queryParams if needed', async () => {
        await auth.accessTokenInfo('access token/123');
        expect(apiClient.request).toHaveBeenCalledWith(
          expect.objectContaining({
            queryParams: expect.objectContaining({
              access_token: 'access token/123',
            }),
          })
        );
      });
      it('should not double encode already-encoded access_token in queryParams', async () => {
        await auth.accessTokenInfo('access%20token%2F123');
        expect(apiClient.request).toHaveBeenCalledWith(
          expect.objectContaining({
            queryParams: expect.objectContaining({
              access_token: 'access%20token%2F123',
            }),
          })
        );
      });
    });
  });
});
