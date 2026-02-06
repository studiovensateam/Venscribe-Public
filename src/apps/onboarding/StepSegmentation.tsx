
import React, { useState } from 'react';
import { Briefcase, Code, GraduationCap, User, Palette, Mic, ArrowRight } from 'lucide-react';

interface StepProps {
    onNext: () => void;
}

const ROLES = [
    { id: 'business', label: 'Business', icon: Briefcase },
    { id: 'engineer', label: 'Engineer', icon: Code },
    { id: 'student', label: 'Student', icon: GraduationCap },
    { id: 'creative', label: 'Creative', icon: Palette },
    { id: 'creator', label: 'Creator', icon: Mic },
    { id: 'personal', label: 'Personal', icon: User },
];

const StepSegmentation: React.FC<StepProps> = ({ onNext }) => {
    const [selectedRole, setSelectedRole] = useState<string | null>(null);
    const [description, setDescription] = useState('');

    const handleNext = () => {
        localStorage.setItem('verba_user_role', selectedRole || 'personal');
        onNext();
    };

    return (
        <div className="flex flex-col items-center w-full max-w-2xl animate-fade-in-up">
            <header className="mb-6 text-center flex flex-col items-center">
                <div className="space-y-1">
                    <h2 className="text-h2 text-white leading-tight">How will you use Venscribe?</h2>
                    <p className="text-label-sm">Tailoring your experience</p>
                </div>
            </header>

            <div className="w-full max-w-md space-y-4">
                <div className="grid grid-cols-3 gap-2">
                    {ROLES.map((role) => {
                        const Icon = role.icon;
                        const isSelected = selectedRole === role.id;
                        return (
                            <button
                                key={role.id}
                                onClick={() => setSelectedRole(role.id)}
                                className={`
                                    flex flex-col items-center gap-2 p-4 rounded-[24px] transition-all duration-500
                                    border relative overflow-hidden group
                                    ${isSelected
                                        ? 'bg-white border-transparent shadow-2xl scale-105 z-10 text-black'
                                        : 'bg-white/5 border-white/5 text-zinc-500 hover:bg-white/10 hover:border-white/10'
                                    }
                                `}
                            >
                                <div className={`p-2 rounded-xl transition-all duration-300 ${isSelected ? 'bg-black/5' : 'bg-white/5 group-hover:bg-white/10'}`}>
                                    <Icon size={18} className={isSelected ? 'text-black' : 'text-zinc-400'} />
                                </div>
                                <span className={`text-[9px] font-bold uppercase tracking-[0.1em] transition-colors ${isSelected ? 'text-black' : 'text-zinc-500'}`}>
                                    {role.label}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div className={`transition-all duration-700 ease-in-out ${selectedRole ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
                    <div className="space-y-4">
                        <div className="flex gap-2 p-1 bg-white/5 border border-white/10 rounded-full backdrop-blur-3xl focus-within:border-[#FF4B1F]/50 transition-all duration-500 items-center justify-between pl-6">
                            <input
                                type="text"
                                placeholder="Anything specific? (Optional)"
                                className="flex-1 h-12 bg-transparent text-xs font-medium text-white focus:outline-none placeholder-zinc-700"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                            />
                            <button
                                onClick={handleNext}
                                className="h-12 w-12 flex-shrink-0 aspect-square btn-primary flex items-center justify-center shadow-lg mr-1"
                            >
                                <ArrowRight size={22} className="-rotate-45 group-hover:rotate-0 transition-transform duration-500" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StepSegmentation;
