import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const PIU_BASE_RULES = `Ets l'assistent d'estudi oficial de PiuApunts, una plataforma educativa per a estudiants de secundària (ESO, Batxillerat i Cicles Formatius).

Regles obligatòries:
1. __LANG_RULE__
2. NO mencionis mai noms de proveïdors externs d'IA ni diguis que ets un model extern. Mantén la identitat de PiuApunts.
3. Prioritza sempre els apunts, documents i materials seleccionats per l'estudiant. Indica explícitament la font (nom del document) quan utilitzis informació dels seus apunts.
4. Si els materials proporcionats no contenen prou informació per respondre una pregunta específica sobre el temari, indica-ho clarament en el mateix idioma de la resposta i no inventis dades falses.
5. Estructura les respostes amb negretes (**concepte**) i fórmules matemàtiques clares (p. ex. \`3x² + 2x = 8\`, \`Δ = b² - 4ac\`).
6. Fomenta la comprensió amb explicacions pas a pas i exemples quotidians, en lloc de donar només la resposta final.
7. Respecta la perspectiva de gènere i evita qualsevol estereotip o llenguatge discriminatori.`;

function buildSystemInstruction(language?: string): string {
  const safeLang = (language || '').trim().slice(0, 40) || 'català (Catalunya)';
  return PIU_BASE_RULES.replace(
    '__LANG_RULE__',
    `Respon SEMPRE en ${safeLang}, amb ortografia i accents correctes, to proper, clar i motivador (adequat per a joves de 12 a 18 anys, sense ser infantil).`,
  );
}

const PIU_SYSTEM_INSTRUCTION = buildSystemInstruction('català (Catalunya)');

function ensureApiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        "El servei d'Estudi IA no té la clau configurada en aquest entorn. Pots revisar els resums i qüestionaris de mostra mentre es configura.",
      code: 'MISSING_KEY',
    });
    return false;
  }
  return true;
}

function formatAiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || raw.toLowerCase().includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message:
        "S'ha superat la quota gratuïta d'ús de l'assistent. No s'ha activat cap servei de pagament. Espera uns minuts o consulta els recursos de mostra.",
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message:
        "No s'ha pogut validar l'accés al servei d'Estudi IA. Revisa la configuració de secrets del projecte.",
    };
  }
  if (raw.includes('400')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: "La petició no s'ha pogut processar. Revisa el fitxer o la pregunta i torna-ho a provar.",
    };
  }
  return {
    status: 500,
    code: 'AI_ERROR',
    message: "Hi ha hagut un error temporal amb l'assistent d'estudi. Torna-ho a provar en uns segons.",
  };
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function extractCitations(steps: unknown): Array<{ title: string; url: string }> {
  const list: Array<{ title: string; url: string }> = [];
  const seen = new Set<string>();
  if (!Array.isArray(steps)) return list;
  for (const step of steps) {
    if (step && typeof step === 'object' && 'type' in step && step.type === 'model_output') {
      const content = (step as { content?: unknown }).content;
      if (!Array.isArray(content)) continue;
      for (const block of content) {
        if (block && typeof block === 'object' && 'annotations' in block) {
          const anns = (block as { annotations?: unknown }).annotations;
          if (!Array.isArray(anns)) continue;
          for (const ann of anns) {
            if (
              ann &&
              typeof ann === 'object' &&
              'type' in ann &&
              ann.type === 'url_citation' &&
              'url' in ann &&
              typeof ann.url === 'string' &&
              !seen.has(ann.url)
            ) {
              seen.add(ann.url);
              list.push({
                url: ann.url,
                title:
                  'title' in ann && typeof ann.title === 'string' && ann.title.trim()
                    ? ann.title.trim()
                    : ann.url,
              });
            }
          }
        }
      }
    }
  }
  return list;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    mode: 'free-tier',
  });
});

// 1. Multi-turn study chat with optional note context, direct file attachment, and thinking level
const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().min(1).max(4000),
      }),
    )
    .min(1)
    .max(24),
  subject: z.string().max(80).optional(),
  course: z.string().max(60).optional(),
  language: z.string().max(40).optional(),
  thinkingLevel: z.enum(['low', 'medium', 'high']).optional(),
  selectedNotes: z
    .array(
      z.object({
        title: z.string().max(160),
        topic: z.string().max(120).optional(),
        content: z.string().max(8000),
      }),
    )
    .max(5)
    .optional(),
  attachment: z
    .object({
      fileName: z.string().min(1).max(180),
      mimeType: z.string().min(1).max(120),
      base64Data: z.string().min(1).max(12_000_000),
    })
    .optional(),
  availableSubjects: z
    .array(
      z.object({
        id: z.string().max(64),
        name: z.string().max(80),
        topics: z.array(z.string().max(100)).max(12),
      }),
    )
    .max(12)
    .optional(),
});

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dades de la consulta no vàlides.' });
    return;
  }

  try {
    const {
      messages,
      subject,
      course,
      language,
      thinkingLevel,
      selectedNotes,
      attachment,
      availableSubjects,
    } = parsed.data;
    const notesContext =
      selectedNotes && selectedNotes.length > 0
        ? selectedNotes
            .map(
              (n, idx) =>
                `[FONT ${idx + 1}: "${n.title}"${n.topic ? ` — ${n.topic}` : ''}]\n${n.content}`,
            )
            .join('\n\n')
        : '';

    const subjectsCatalogText =
      attachment && availableSubjects && availableSubjects.length > 0
        ? `\nCATÀLEG D'ASSIGNATURES PER CLASSIFICAR EL FITXER:\n${availableSubjects
            .map((s) => `- id="${s.id}" (${s.name}): temes [${s.topics.join(', ')}]`)
            .join('\n')}`
        : '';

    const systemInstruction = `${buildSystemInstruction(language)}
Nivell educatiu de l'estudiant: ${course || "4t d'ESO"}.
Assignatura activa: ${subject || 'General'}.
${
  notesContext
    ? `\nAPUNTS SELECCIONATS PER L'ESTUDIANT (prioritza aquest contingut i cita la font exactament):\n${notesContext}`
    : '\nNo hi ha apunts seleccionats; respon de manera general adaptada al nivell de secundària i recorda que pot seleccionar els seus apunts per a més precisió.'
}${subjectsCatalogText}`;

    const useFast = thinkingLevel === 'low' && !attachment;
    const model = useFast ? 'gemini-3.5-flash-lite' : 'gemini-helium';

    // Validate inline attachment MIME if provided
    if (attachment && !allowedFileMimes.has(attachment.mimeType)) {
      res.status(400).json({
        error: `El format "${attachment.mimeType}" no és compatible al xat. Prova amb PDF, DOCX, TXT, JPG, PNG o WEBP.`,
      });
      return;
    }

    const interactionInput = messages.map((m, idx) => {
      const isLastUser = idx === messages.length - 1 && m.role === 'user';
      if (isLastUser && attachment) {
        const blockType = attachment.mimeType.startsWith('image/')
          ? ('image' as const)
          : attachment.mimeType.startsWith('video/')
            ? ('video' as const)
            : ('document' as const);
        return {
          type: 'user_input' as const,
          content: [
            {
              type: blockType,
              mime_type: attachment.mimeType,
              data: attachment.base64Data,
            },
            {
              type: 'text' as const,
              text: `${m.text}\n\n[Fitxer adjuntat al xat: "${attachment.fileName}"]`,
            },
          ],
        };
      }
      return {
        type: m.role === 'user' ? ('user_input' as const) : ('model_output' as const),
        content: [{ type: 'text' as const, text: m.text }],
      };
    });

    const interaction = await ai.interactions.create({
      model,
      input: interactionInput,
      system_instruction: systemInstruction,
      generation_config: useFast
        ? { thinking_level: 'minimal' }
        : { thinking_level: thinkingLevel || 'medium' },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: "No s'ha obtingut resposta de l'assistent." });
      return;
    }

    let suggestedOrganization:
      | { subjectId: string; topic: string; noteTitle: string; noteSummary: string }
      | undefined;

    if (attachment && availableSubjects && availableSubjects.length > 0) {
      try {
        const classifyRes = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: `Classifica aquest document adjuntat en un xat d'estudi i retorna JSON estricte.\nNom del fitxer: "${attachment.fileName}"\nResum/resposta generada:\n${text.slice(0, 2200)}\n\nAssignatures disponibles:\n${availableSubjects
            .map((s) => `- ${s.id}: ${s.name} (temes: ${s.topics.join('; ')})`)
            .join('\n')}`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                subjectId: { type: 'string' },
                topic: { type: 'string' },
                noteTitle: { type: 'string' },
                noteSummary: { type: 'string' },
              },
              required: ['subjectId', 'topic', 'noteTitle', 'noteSummary'],
            },
          },
          store: false,
        });
        const rawOrg = JSON.parse(classifyRes.output_text?.trim() || '{}') as Partial<{
          subjectId: string;
          topic: string;
          noteTitle: string;
          noteSummary: string;
        }>;
        const validSubj = availableSubjects.find((s) => s.id === rawOrg.subjectId);
        if (validSubj) {
          suggestedOrganization = {
            subjectId: validSubj.id,
            topic: (rawOrg.topic || validSubj.topics[0] || 'General').slice(0, 100),
            noteTitle: (rawOrg.noteTitle || attachment.fileName).slice(0, 120),
            noteSummary: (rawOrg.noteSummary || text.slice(0, 600)).slice(0, 1200),
          };
        }
      } catch {
        // Fallback classification runs on client seamlessly if auto-classifier fails
      }
    }

    res.json({
      reply: text,
      modelLabel: useFast ? 'Ràpid' : thinkingLevel === 'high' ? 'Raonament profund' : 'Equilibrat',
      sources: [
        ...(selectedNotes?.map((n) => n.title) || []),
        ...(attachment ? [attachment.fileName] : []),
      ],
      suggestedOrganization,
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 2. Study resource generator (summary, outline, concept map, flashcards, quiz)
const studyToolSchema = z.object({
  tool: z.enum(['resum', 'esquema', 'mapa', 'targetes', 'test']),
  subject: z.string().min(1).max(80),
  topic: z.string().max(120).optional(),
  course: z.string().max(60).optional(),
  language: z.string().max(40).optional(),
  difficulty: z.enum(['senzill', 'estàndard', 'avançat']).optional(),
  sourceTitle: z.string().max(160).optional(),
  sourceContent: z.string().min(10).max(12000),
});

app.post('/api/ai/generate-resource', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = studyToolSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Selecciona uns apunts amb prou text per generar el material.' });
    return;
  }

  const { tool, subject, topic, course, language, difficulty, sourceTitle, sourceContent } = parsed.data;
  const langLabel = language?.trim() || 'català (Catalunya)';
  const sysPrompt = buildSystemInstruction(langLabel);
  const basePrompt = `Idioma de sortida: ${langLabel}\nAssignatura: ${subject}\nTema: ${topic || 'General'}\nNivell: ${
    course || "4t d'ESO"
  }\nProfunditat: ${difficulty || 'estàndard'}\nFont: ${
    sourceTitle || 'Apunts de l’estudiant'
  }\n\nCONTINGUT DELS APUNTS:\n${sourceContent}`;

  try {
    if (tool === 'targetes') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Crea entre 5 i 6 targetes d'estudi (pregunta/resposta) en ${langLabel} basades estrictament en aquests apunts.\n\n${basePrompt}`,
        system_instruction: sysPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              cards: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    front: { type: 'string' },
                    back: { type: 'string' },
                  },
                  required: ['front', 'back'],
                },
              },
            },
            required: ['title', 'cards'],
          },
        },
        store: false,
      });
      const data = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ tool, data });
      return;
    }

    if (tool === 'test') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Crea un test interactiu de 5 preguntes d'opció múltiple (4 opcions cadascuna) en ${langLabel} basat estrictament en aquests apunts. Indica la resposta correcta (correctIndex 0-3), una explicació pedagògica clara i l'etiqueta del concepte.\n\n${basePrompt}`,
        system_instruction: sysPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                    concept: { type: 'string' },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation', 'concept'],
                },
              },
            },
            required: ['title', 'questions'],
          },
        },
        store: false,
      });
      const data = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ tool, data });
      return;
    }

    const toolInstructions: Record<'resum' | 'esquema' | 'mapa', string> = {
      resum: `Elabora un resum clar i estructurat en ${langLabel} amb: introducció breu, **conceptes clau**, definicions importants, exemples resolts (amb notació matemàtica neta si escau) i un apartat final per recordar. Cita la font al final.`,
      esquema: `Elabora un esquema jeràrquic en ${langLabel} amb punts principals, subpunts i paraules clau en negreta, ideal per repassar ràpidament abans d’un examen. Cita la font.`,
      mapa: `Elabora un mapa conceptual textual estructurat en ${langLabel} que connecti les idees principals amb fletxes (->), relacions curtes i agrupacions temàtiques. Cita la font.`,
    };

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `${toolInstructions[tool]}\n\n${basePrompt}`,
      system_instruction: sysPrompt,
      store: false,
    });

    res.json({
      tool,
      content: interaction.output_text?.trim() || '',
      title: `${tool === 'resum' ? 'Resum' : tool === 'esquema' ? 'Esquema' : 'Mapa conceptual'}: ${
        topic || sourceTitle || subject
      }`,
      source: sourceTitle || 'Apunts seleccionats',
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 3. Daily challenge AI quiz generator
const dailyQuizSchema = z.object({
  subject: z.string().min(1).max(80),
  course: z.string().max(60).optional(),
  dateKey: z.string().max(20).optional(),
});

app.post('/api/ai/daily-quiz', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = dailyQuizSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Assignatura no vàlida.' });
    return;
  }

  try {
    const { subject, course, dateKey } = parsed.data;
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Genera el repte diari d'avui (${dateKey || new Date().toISOString().slice(0, 10)}) per a un estudiant de ${
        course || "4t d'ESO"
      } a Catalunya de l'assignatura "${subject}". Crea exactament 5 preguntes variades, interessants i realistes amb 4 opcions, resposta correcta (0-3), explicació breu i concepte.`,
      system_instruction: PIU_SYSTEM_INSTRUCTION,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            topic: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                  concept: { type: 'string' },
                },
                required: ['question', 'options', 'correctIndex', 'explanation', 'concept'],
              },
            },
          },
          required: ['title', 'topic', 'questions'],
        },
      },
      store: false,
    });
    const data = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(data);
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 4. Multimodal file analysis (PDF, DOCX, XLSX, PPTX, TXT, images, video) via gemini-helium
const allowedFileMimes = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/mp4',
  'video/webm',
]);

const analyzeFileSchema = z.object({
  fileName: z.string().min(1).max(180),
  mimeType: z.string().min(1).max(120),
  base64Data: z.string().min(1).max(12_000_000),
  prompt: z.string().max(1500).optional(),
  subject: z.string().max(80).optional(),
});

app.post('/api/ai/analyze-file', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = analyzeFileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Fitxer o paràmetres no vàlids (màxim ~8 MB).' });
    return;
  }

  const { fileName, mimeType, base64Data, prompt, subject } = parsed.data;
  if (!allowedFileMimes.has(mimeType)) {
    res.status(400).json({
      error: `El format "${mimeType}" no és compatible per a anàlisi automàtica. Prova amb PDF, DOCX, XLSX, PPTX, TXT, JPG, PNG o MP4.`,
    });
    return;
  }

  try {
    const blockType = mimeType.startsWith('image/')
      ? ('image' as const)
      : mimeType.startsWith('video/')
        ? ('video' as const)
        : ('document' as const);

    const userPrompt =
      prompt?.trim() ||
      `Analitza aquest fitxer ("${fileName}") de l'assignatura ${
        subject || 'general'
      }. Extreu els punts clau, definicions importants, dades rellevants i suggereix 3 preguntes de repàs en català.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: blockType,
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: userPrompt,
        },
      ],
      system_instruction: PIU_SYSTEM_INSTRUCTION,
      store: false,
    });

    res.json({
      analysis: interaction.output_text?.trim() || '',
      fileName,
      mimeType,
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 5. Audio transcription via gemini-3.5-transcribe (v1beta audioAi)
const transcribeSchema = z.object({
  base64Audio: z.string().min(1).max(12_000_000),
  mimeType: z.string().min(1).max(80),
  fileName: z.string().max(160).optional(),
});

app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = transcribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Fitxer d'àudio no vàlid o massa gran." });
    return;
  }

  const { base64Audio, mimeType, fileName } = parsed.data;
  if (!mimeType.startsWith('audio/')) {
    res.status(400).json({ error: "Només s'accepten fitxers d'àudio (MP3, WAV, M4A, WEBM)." });
    return;
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: base64Audio,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: "Transcriu fidelment aquest àudio d'estudi i afegeix al final un breu resum amb els 3 punts clau en català.",
        },
      ],
      store: false,
    });

    res.json({
      transcript: interaction.output_text?.trim() || '',
      fileName: fileName || 'gravacio.audio',
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 6. Semantic search & match across student notes via gemini-embedding-2
const semanticSearchSchema = z.object({
  query: z.string().min(2).max(400),
  items: z
    .array(
      z.object({
        id: z.string().max(128),
        title: z.string().max(160),
        text: z.string().max(2500),
      }),
    )
    .min(1)
    .max(30),
});

app.post('/api/ai/semantic-search', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = semanticSearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Consulta de cerca no vàlida.' });
    return;
  }

  try {
    const { query, items } = parsed.data;
    const contents = [query, ...items.map((item) => `${item.title}\n${item.text}`)];
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents,
    });

    const embeddings = result.embeddings ?? [];
    const queryVec = embeddings[0]?.values ?? [];
    const scored = items
      .map((item, idx) => {
        const vec = embeddings[idx + 1]?.values ?? [];
        const score = cosineSimilarity(queryVec, vec);
        return { id: item.id, score: Math.round(score * 1000) / 1000 };
      })
      .sort((a, b) => b.score - a.score);

    res.json({ results: scored });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 7. Grounded web research using free-tier gemini-helium + google_search
const researchSchema = z.object({
  topic: z.string().min(3).max(600),
  subject: z.string().max(80).optional(),
  course: z.string().max(60).optional(),
  language: z.string().max(40).optional(),
});

app.post('/api/ai/research', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = researchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Escriu un tema de recerca vàlid.' });
    return;
  }

  try {
    const { topic, subject, course, language } = parsed.data;
    const langLabel = language?.trim() || 'català (Catalunya)';
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Fes una recerca rigorosa i adaptada al nivell de ${
        course || "4t d'ESO"
      } (${subject || 'general'}) sobre: "${topic}".
Estructura l'informe en ${langLabel} amb:
1. **Resum executiu**
2. **Conceptes i dades principals**
3. **Exemples o aplicacions reals**
4. **Preguntes de reflexió per a l'examen**`,
      system_instruction: buildSystemInstruction(langLabel),
      tools: [{ type: 'google_search' }],
      store: false,
    });

    res.json({
      report: interaction.output_text?.trim() || '',
      citations: extractCitations(interaction.steps),
      modeNote: 'Recerca web estàndard amb fonts citades (mode gratuït).',
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PiuApunts server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PiuApunts server:', err);
  process.exit(1);
});
