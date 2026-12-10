import React, { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Hammer,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { SkyBackdrop } from '../components/CarnivalArt';
import { ModeTopBar } from '../components/ModeTopBar';
import {
  getWorkshopTemplate,
  WORKSHOP_TEMPLATES,
  WORKSHOP_TOOLS,
} from '../modes/freebuild/IslandTemplates';
import { savedDesignRepository } from '../modes/freebuild/SavedDesignRepository';
import { GameMode } from '../types/carnival';
import { WorkshopDesign, WorkshopTemplateId } from '../types/modes';

interface FreeBuildHubProps {
  mode: GameMode;
  onChangeMode: (mode: GameMode) => void;
  onBack: () => void;
  onEnterWorkshop: (designId: string, startInTest: boolean) => void;
}

export const FreeBuildHub: React.FC<FreeBuildHubProps> = ({
  mode,
  onChangeMode,
  onBack,
  onEnterWorkshop,
}) => {
  const [designs, setDesigns] = useState<WorkshopDesign[]>(() =>
    savedDesignRepository.listDesigns()
  );
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('Sky Island Creation');
  const [newTemplateId, setNewTemplateId] = useState<WorkshopTemplateId>('archipelago_starter');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const refresh = () => setDesigns(savedDesignRepository.listDesigns());

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const created = savedDesignRepository.createDesign(newName, newTemplateId);
    refresh();
    setShowCreateModal(false);
    setNewName('Sky Island Creation');
    onEnterWorkshop(created.id, false);
  };

  const handleStartRename = (d: WorkshopDesign) => {
    setRenamingId(d.id);
    setRenameText(d.name);
  };

  const handleConfirmRename = (id: string) => {
    savedDesignRepository.renameDesign(id, renameText);
    setRenamingId(null);
    refresh();
  };

  const activeDesign = designs[0];

  return (
    <SkyBackdrop>
      <ModeTopBar
        mode={mode}
        onChangeMode={onChangeMode}
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="btn-carnival-green flex items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 font-display text-sm font-bold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Island
          </button>
        }
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 sm:px-8">
        {/* Workshop Hero Card */}
        <section className="rounded-3xl border-4 border-amber-800 bg-gradient-to-r from-sky-900 via-indigo-900 to-fuchsia-900 p-5 text-white shadow-xl">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-amber-950">
                <Hammer className="h-3.5 w-3.5" />
                SkyBuilder Workshop
              </div>
              <h1 className="font-display mt-2 text-3xl font-bold sm:text-4xl">
                Build Your Own Sky Island
              </h1>
              <p className="mt-1.5 text-sm font-semibold text-sky-100">
                No timers, no races—place Bridges, Ladders, Platforms, Ramps, Towers, Bounce Pads,
                Wind Launchers, and Sky Ziplines anywhere, then hop straight in to test your creation!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {activeDesign && (
                <>
                  <button
                    type="button"
                    onClick={() => onEnterWorkshop(activeDesign.id, false)}
                    className="btn-carnival-pink flex items-center gap-2 rounded-2xl px-5 py-3 font-display text-base font-bold text-white cursor-pointer"
                  >
                    <Hammer className="h-5 w-5" />
                    Enter Workshop
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterWorkshop(activeDesign.id, true)}
                    className="btn-carnival-green flex items-center gap-2 rounded-2xl px-5 py-3 font-display text-base font-bold text-white cursor-pointer"
                  >
                    <Play className="h-5 w-5 fill-white" />
                    Test My Creation
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Building Toolbox Preview */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {WORKSHOP_TOOLS.map((tool) => (
              <div
                key={tool.id}
                className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-sky-50"
              >
                <span className="text-base">{tool.icon}</span>
                <span className="truncate">{tool.shortLabel}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Island Templates Quick-Create */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-sky-950">
              Island Templates (Quick Start)
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {WORKSHOP_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="carnival-panel flex flex-col justify-between rounded-2xl p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm"
                      style={{ backgroundColor: tpl.accentColor }}
                    >
                      <Layers className="h-4 w-4" />
                    </span>
                    <span className="text-[11px] font-extrabold text-amber-800">
                      {tpl.platforms.length} Isles
                    </span>
                  </div>
                  <h3 className="font-display mt-2 text-base font-bold text-slate-900">
                    {tpl.name}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-slate-700">{tpl.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const created = savedDesignRepository.createDesign(
                      `${tpl.name} Build`,
                      tpl.id
                    );
                    refresh();
                    onEnterWorkshop(created.id, false);
                  }}
                  className="btn-carnival-blue mt-3 w-full rounded-xl py-1.5 font-display text-xs font-bold text-white cursor-pointer"
                >
                  Create From Template
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Saved Island Designs */}
        <section className="pb-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-sky-950">
              Saved Island Designs ({designs.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {designs.map((design) => {
              const tpl = getWorkshopTemplate(design.templateId);
              const isRenaming = renamingId === design.id;
              return (
                <div
                  key={design.id}
                  className="carnival-panel flex flex-col justify-between rounded-2xl p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      {isRenaming ? (
                        <div className="flex flex-1 items-center gap-1.5">
                          <input
                            type="text"
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            className="w-full rounded-lg border-2 border-sky-600 bg-white px-2 py-1 text-sm font-bold text-slate-900"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleConfirmRename(design.id)}
                            aria-label="Confirm rename"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white cursor-pointer"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            aria-label="Cancel rename"
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-500 text-white cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div>
                            <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-700">
                              {tpl.name}
                            </div>
                            <h3 className="font-display text-lg font-bold text-slate-900">
                              {design.name}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleStartRename(design)}
                            aria-label="Rename design"
                            className="rounded-lg bg-amber-200 p-1.5 text-amber-900 hover:bg-amber-300 cursor-pointer"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>

                    <div className="mt-2 flex items-center gap-3 text-xs font-bold text-slate-700">
                      <span>{design.objects.length} Built Pieces</span>
                      <span>•</span>
                      <span>Updated {new Date(design.lastModified).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-amber-300 pt-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          savedDesignRepository.duplicateDesign(design.id);
                          refresh();
                        }}
                        title="Duplicate"
                        className="rounded-lg bg-sky-100 p-2 text-sky-900 hover:bg-sky-200 cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          savedDesignRepository.resetDesign(design.id);
                          refresh();
                        }}
                        title="Reset to template"
                        className="rounded-lg bg-amber-100 p-2 text-amber-900 hover:bg-amber-200 cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          savedDesignRepository.deleteDesign(design.id);
                          refresh();
                        }}
                        title="Delete"
                        className="rounded-lg bg-rose-100 p-2 text-rose-800 hover:bg-rose-200 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEnterWorkshop(design.id, true)}
                        className="btn-carnival-green rounded-xl px-3 py-1.5 font-display text-xs font-bold text-white cursor-pointer"
                      >
                        Test
                      </button>
                      <button
                        type="button"
                        onClick={() => onEnterWorkshop(design.id, false)}
                        className="btn-carnival-pink rounded-xl px-3.5 py-1.5 font-display text-xs font-bold text-white cursor-pointer"
                      >
                        Build
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Create New Island Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
          <form
            onSubmit={handleCreate}
            className="carnival-panel w-full max-w-md rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-sky-950">
                Create New Island
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg bg-slate-200 p-1.5 text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="mt-4 block text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Island Name
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-amber-700 bg-white px-3 py-2 text-sm font-bold text-slate-900"
              required
            />

            <label className="mt-4 block text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Starter Template
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {WORKSHOP_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setNewTemplateId(t.id)}
                  className={`rounded-xl border-2 p-2.5 text-left text-xs font-bold cursor-pointer ${
                    newTemplateId === t.id
                      ? 'border-pink-600 bg-pink-100 text-pink-950'
                      : 'border-amber-300 bg-white text-slate-800'
                  }`}
                >
                  <div className="font-display text-sm font-bold">{t.name}</div>
                  <div className="text-[11px] opacity-80">{t.subtitle}</div>
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="btn-carnival-green mt-5 w-full rounded-2xl py-3 font-display text-base font-bold text-white cursor-pointer"
            >
              Launch SkyBuilder Workshop
            </button>
          </form>
        </div>
      )}
    </SkyBackdrop>
  );
};
