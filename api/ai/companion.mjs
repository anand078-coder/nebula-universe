import { handleCompanionRequest } from '../../server/companionEngine.mjs';
import { createVercelJsonHandler } from '../../server/vercelAdapter.mjs';

export default createVercelJsonHandler(handleCompanionRequest);
