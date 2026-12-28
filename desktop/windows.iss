#define AppName "OwnNoted"
#define AppVersion "0.17.1"
#define AppExe "OwnNoted.exe"

[Setup]
AppId=com.profunction.ownnoted
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=OwnNoted
DefaultDirName={localappdata}\Programs\OwnNoted
DefaultGroupName=OwnNoted
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=OwnNoted-{#AppVersion}-Windows-x64-Setup
SetupIconFile=..\.windows\OwnNoted\resources\app\ownnoted.ico
UninstallDisplayIcon={app}\resources\app\ownnoted.ico
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern

[Files]
Source: "..\.windows\OwnNoted\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\OwnNoted"; Filename: "{app}\{#AppExe}"; IconFilename: "{app}\resources\app\ownnoted.ico"; WorkingDir: "{app}"
Name: "{autoprograms}\OwnNoted - Set up local AI"; Filename: "{app}\Install-Ollama-for-OwnNoted.cmd"; WorkingDir: "{app}"
Name: "{autodesktop}\OwnNoted"; Filename: "{app}\{#AppExe}"; IconFilename: "{app}\resources\app\ownnoted.ico"; WorkingDir: "{app}"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked

[Run]
Filename: "{app}\{#AppExe}"; Description: "Launch OwnNoted"; Flags: nowait postinstall skipifsilent
