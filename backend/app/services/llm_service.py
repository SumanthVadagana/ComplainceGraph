import openai
import logging
from typing import Callable, Any
from app.core.config import settings

logger = logging.getLogger("compliance_rag.llm_service")


def call_gemini_with_fallback(func: Callable[[openai.OpenAI], Any]) -> Any:
    """
    Executes a callback function using the list of configured Gemini API keys in sequence.
    If one key fails with a quota or rate-limit exception, it retries using the next backup key slot.
    """
    keys = []
    # Fetch all non-empty API keys
    if settings.OPENAI_API_KEY:
        keys.append(settings.OPENAI_API_KEY)
    if settings.GEMINI_API_KEY_1:
        keys.append(settings.GEMINI_API_KEY_1)
    if settings.GEMINI_API_KEY_2:
        keys.append(settings.GEMINI_API_KEY_2)
    if settings.GEMINI_API_KEY_3:
        keys.append(settings.GEMINI_API_KEY_3)

    # De-duplicate while preserving order
    seen = set()
    deduped_keys = []
    for k in keys:
        if k not in seen:
            seen.add(k)
            deduped_keys.append(k)

    # Fallback default initialization if no keys configured
    if not deduped_keys:
        logger.warning("No API keys found in slots. Running with default client...")
        client = openai.OpenAI(base_url=settings.OPENAI_BASE_URL or None)
        return func(client)

    last_err = None
    for idx, key in enumerate(deduped_keys):
        try:
            client = openai.OpenAI(
                api_key=key,
                base_url=settings.OPENAI_BASE_URL or None
            )
            return func(client)
        except Exception as e:
            err_str = str(e)
            # Match common rate limit, quota exceeded, or too many requests error indicators
            is_quota_error = (
                "429" in err_str or 
                "quota" in err_str.lower() or 
                "limit" in err_str.lower() or 
                "exhausted" in err_str.lower()
            )
            if is_quota_error and idx < len(deduped_keys) - 1:
                logger.warning(
                    f"LLM API Key slot {idx} hit quota/rate limit. "
                    f"Error: {err_str[:150]}. Automatically rotating to backup key slot {idx + 1}..."
                )
                last_err = e
                continue
            else:
                raise e

    if last_err:
        raise last_err
